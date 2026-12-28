use image::{
    Rgb, RgbImage,
    imageops::{FilterType::Lanczos3, crop_imm, replace, resize},
};
fn main() {
    std::fs::create_dir_all("target").unwrap();
    let load = |k: &str| {
        let im = image::open(format!("Bark-4K/bark_willow_{k}_4k.png")).unwrap();
        println!("{} {:?} {}x{}", k, im.color(), im.width(), im.height());
        assert_eq!((im.width(), im.height()), (4096, 4096));
        im
    };
    let a = load("diff").into_rgb8();
    let n = load("nor_gl").into_rgb8();
    let r = load("rough").into_luma8();
    let h = load("disp").into_luma16();
    let lit = RgbImage::from_fn(4096, 4096, |x, y| {
        let [u, v, w] = n.get_pixel(x, y).0.map(|i| i as f32 / 127.5 - 1.);
        let l = (-0.788 * u + 0.475 * v + 0.392 * w).max(0.);
        let nh = (-0.472 * u + 0.285 * v + 0.834 * w).clamp(0., 1.);
        let m = (r.get_pixel(x, y)[0] as f32 / 255.).max(0.17).powi(4);
        let spec = 0.01 * m / ((nh * nh * (m - 1.) + 1.).powi(2) * w.max(0.2)) * l;
        Rgb(a.get_pixel(x, y).0.map(|i| {
            ((((i as f32 / 255.).powf(2.2) * (0.31 + 1.85 * l) + spec).powf(1. / 2.2) * 255.)
                .round()) as u8
        }))
    });
    let mut board = RgbImage::from_pixel(1440, 1080, Rgb([24, 26, 28]));
    replace(&mut board, &resize(&lit, 716, 716, Lanczos3), 0, 0);
    replace(
        &mut board,
        &crop_imm(&lit, 1690, 1690, 716, 716).to_image(),
        724,
        0,
    );
    for (i, map) in [&a, &n].iter().enumerate() {
        replace(
            &mut board,
            &resize(*map, 354, 354, Lanczos3),
            i as i64 * 362,
            726,
        );
    }
    let rough = resize(&r, 354, 354, Lanczos3);
    let height = resize(&h, 354, 354, Lanczos3);
    for y in 0..354 {
        for x in 0..354 {
            board.put_pixel(724 + x, 726 + y, Rgb([rough.get_pixel(x, y)[0]; 3]));
            board.put_pixel(
                1086 + x,
                726 + y,
                Rgb([(height.get_pixel(x, y)[0] >> 8) as u8; 3]),
            );
        }
    }
    for (s, im) in [
        ("DIFF", image::DynamicImage::ImageRgb8(a)),
        ("NOR", image::DynamicImage::ImageRgb8(n)),
        ("ROUGH", image::DynamicImage::ImageLuma8(r)),
        ("DISP", image::DynamicImage::ImageLuma16(h)),
    ] {
        im.resize_exact(1024, 1024, Lanczos3)
            .to_rgb8()
            .save(format!("target/{s}.png"))
            .unwrap();
    }
    board.save("Bark-preview.png").unwrap();
    resize(&board, 800, 600, Lanczos3)
        .save("target/check.jpg")
        .unwrap();
}
