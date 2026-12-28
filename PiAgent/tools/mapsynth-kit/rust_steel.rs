use mapsynth::{
    field::{Field, par_rows},
    material::Material,
    noise::{fbm, fbm_aniso},
    solid::{At, Matter, look},
};
fn s(a: f32, b: f32, x: f32) -> f32 {
    let t = ((x - a) / (b - a)).clamp(0., 1.);
    t * t * (3. - 2. * t)
}
pub fn generate(n: usize, seed: u32, amount: f32) -> (Material, image::GrayImage) {
    let size = 0.48;
    let mut data = vec![([0.; 3], 0., 0., 0.); n * n];
    par_rows(&mut data, n, |y, row| {
        for (x, o) in row.iter_mut().enumerate() {
            let u = x as f32 / n as f32;
            let v = y as f32 / n as f32;
            let a = At {
                p: [(u - 0.5) * size, (0.5 - v) * size, 0.01],
                half: [0.24, 0.24, 0.01],
                px: size / n as f32,
                seed,
                ..Default::default()
            };
            let l = look(Matter::MillSteel, &a);
            let f = |p, k, i| fbm(u, v, p, k, 0.53, i ^ seed ^ 17);
            let grit = f(620, 3, 77);
            let flake = f(86, 5, 53);
            let grain = fbm_aniso(u, v, 9, 1250, 2, 0.6, 41);
            let drip = fbm_aniso(u, v, 88, 6, 4, 0.53, 702);
            let wet = f(4, 8, 32) + 0.35 * f(15, 6, 65) + 0.17 * drip;
            let oxidation =
                (amount - 0.5) * 0.65 + wet + 0.38 * (1. - l.metal) + 0.32 * flake + 0.17 * grit;
            let rust = s(0.019, 0.063, oxidation);
            let rim = s(-0.035, 0.04, oxidation) * (1. - s(0.045, 0.11, oxidation));
            let deep = s(0.08, 0.38, oxidation + 0.28 * flake);
            let pit = s(0.18, 0.42, grit + flake * 0.6) * rust;
            let gold = s(0.03, 0.36, f(32, 5, 17) + 0.43 * grit + 0.12 * drip);
            let mut c = [0.; 3];
            for i in 0..3 {
                let steel = (l.albedo[i] * 1.48 + [0.017, 0.026, 0.035][i])
                    * (1. + 0.35 * grain + 0.22 * flake + 0.16 * grit);
                let oxide = ([0.36, 0.077, 0.014][i] + gold * [0.25, 0.15, 0.033][i])
                    * (1. - 0.78 * deep)
                    * (1. + 0.74 * grit + 0.35 * flake)
                    * (1. - 0.64 * pit);
                c[i] = (steel * (1. - rust) + oxide * rust) * (1. - 0.59 * rim);
            }
            let h = l.height * 0.7
                + 0.000023 * grain
                + 0.000018 * grit
                + 0.000035 * flake
                + rust * (0.000115 + 0.00020 * grit + 0.00024 * flake - 0.00017 * deep)
                - 0.00011 * rim
                - 0.00019 * pit;
            *o = (
                c,
                h,
                (0.34
                    + 0.16 * (l.rough - 0.45)
                    + 0.09 * grain
                    + 0.14 * flake
                    + 0.11 * grit
                    + 0.48 * rust
                    + 0.12 * rim)
                    .clamp(0.19, 0.99),
                1. - rust,
            );
        }
    });
    let m = Material {
        n,
        size_m: size,
        albedo: data.iter().map(|a| a.0).collect(),
        height: Field {
            n,
            d: data.iter().map(|a| a.1).collect(),
        },
        rough: Field {
            n,
            d: data.iter().map(|a| a.2).collect(),
        },
    };
    let metal = data.iter().map(|a| (a.3 * 255.).round() as u8).collect();
    (
        m,
        image::GrayImage::from_raw(n as u32, n as u32, metal).unwrap(),
    )
}
