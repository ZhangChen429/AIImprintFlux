use image::{
    Rgb, RgbImage,
    imageops::{FilterType::Lanczos3, replace, resize},
};
use mapsynth::material::{from_srgb, to_srgb};
pub fn render(size: u32, suffix: &str) {
    let load = |k: &str| {
        let im = image::open(format!("material_{k}_{suffix}.png")).unwrap();
        assert_eq!((im.width(), im.height()), (size, size));
        println!("{} {:?}", k, im.color());
        im
    };
    let a = load("diff").into_rgb8();
    let n = load("nor_gl").into_rgb8();
    let r = load("rough").into_luma8();
    let m = load("metal").into_luma8();
    let h = load("disp").into_luma8();
    let shade = |i: u32, j: u32, x: f32, y: f32, z: f32| {
        let c = a.get_pixel(i, j).0.map(|a| from_srgb(a as f32 / 255.));
        let [u, v, w] = n.get_pixel(i, j).0.map(|a| a as f32 / 127.5 - 1.);
        let k = (1. - y * y).sqrt().max(0.001);
        let nx = (u * z - v * x * y) / k + w * x;
        let ny = v * k + w * y;
        let nz = ((-u * x - v * y * z) / k + w * z).clamp(0.001, 1.);
        let metal = m.get_pixel(i, j)[0] as f32 / 255.;
        let rough = r.get_pixel(i, j)[0] as f32 / 255.;
        let rx = 2. * nx * nz;
        let ry = 2. * ny * nz;
        let rz = 2. * nz * nz - 1.;
        let key = (-0.54 * nx + 0.69 * ny + 0.48 * nz).max(0.);
        let fill = (0.91 * nx + 0.25 * ny - 0.32 * nz).max(0.);
        let lobe = |d: f32, width: f32| {
            let q = width + rough.powi(4);
            width / q * ((d.min(1.) - 1.) / q).exp()
        };
        let soft = lobe(-0.54 * rx + 0.69 * ry + 0.48 * rz, 0.085) * 3.8;
        let strip = lobe(0.91 * rx + 0.25 * ry - 0.32 * rz, 0.029) * 5.;
        let band = lobe(-0.87 * rx + 0.1 * ry - 0.48 * rz, 0.018) * 2.8;
        let mut rgb = [0; 3];
        for t in 0..3 {
            let f0 = metal * c[t] + (1. - metal) * 0.04;
            let fresnel = f0 + (1. - f0) * (1. - nz).powi(5) * (1. - rough);
            let reflected = soft * [1., 0.95, 0.87][t]
                + strip * [0.72, 0.88, 1.][t]
                + band
                + 0.10
                + 0.32 * (0.5 + 0.5 * ry)
                + 0.24 * (-ry).max(0.);
            let diffuse = c[t] * (1. - metal) * (0.22 + key * 1.28 + fill * 0.55 + 0.18 * ny);
            let b = diffuse + reflected * fresnel;
            rgb[t] = (255. * to_srgb(b / (1. + 0.63 * b))) as u8;
        }
        Rgb(rgb)
    };
    let sphere = RgbImage::from_fn(2320, 2320, |i, j| {
        let x = (i as f32 - 1160.) / 1030.;
        let y = (1130. - j as f32) / 1030.;
        let z2 = 1. - x * x - y * y;
        if z2 <= 0. {
            let b = (24. + 20. * (1. - 0.6 * x * x - 0.6 * y * y)
                - 22. * (-3.8 * x * x - 145. * (y + 1.015).powi(2)).exp())
            .max(4.) as u8;
            return Rgb([b, b + 2, b + 4]);
        }
        let z = z2.sqrt();
        let p = std::f32::consts::PI;
        shade(
            ((0.5 + x.atan2(z) / p) * (size - 1) as f32) as u32,
            ((0.5 - y.asin() / p) * (size - 1) as f32) as u32,
            x,
            y,
            z,
        )
    });
    let mut board = RgbImage::from_pixel(1600, 1120, Rgb([18, 20, 22]));
    replace(&mut board, &resize(&sphere, 796, 796, Lanczos3), 0, 0);
    let detail = RgbImage::from_fn(1592, 1592, |i, j| {
        shade(
            (i + 1290) * size / 4096,
            (j + 1200) * size / 4096,
            -0.22,
            0.26,
            0.9402,
        )
    });
    replace(&mut board, &resize(&detail, 796, 796, Lanczos3), 804, 0);
    for (i, map) in [&a, &n].iter().enumerate() {
        replace(
            &mut board,
            &resize(*map, 312, 312, Lanczos3),
            i as i64 * 322,
            808,
        );
    }
    for (i, map) in [&r, &m, &h].iter().enumerate() {
        let g = resize(*map, 312, 312, Lanczos3);
        replace(
            &mut board,
            &RgbImage::from_fn(312, 312, |x, y| Rgb([g.get_pixel(x, y)[0]; 3])),
            644 + i as i64 * 322,
            808,
        );
    }
    board.save("preview.png").unwrap();
    resize(&board, 900, 630, Lanczos3)
        .save("preview.jpg")
        .unwrap();
}
