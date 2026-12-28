mod rust_steel;
mod steel_preview;

fn main() {
    let args: Vec<_> = std::env::args().skip(1).collect();
    assert_eq!(args.len(), 4, "material size seed rustAmount");
    let size: usize = args[1].parse().unwrap();
    let seed: u32 = args[2].parse().unwrap();
    let amount: f32 = args[3].parse().unwrap();
    assert!([512, 1024, 2048, 4096].contains(&size) && (0.0..=1.0).contains(&amount));
    let (mat, metal) = match args[0].as_str() {
        "rust_steel" => rust_steel::generate(size, seed, amount),
        name => (
            mapsynth::grow(name, size, seed.into()).expect("Unknown material"),
            image::GrayImage::new(size as u32, size as u32),
        ),
    };
    let suffix = if size == 512 {
        "512".to_string()
    } else {
        format!("{}k", size / 1024)
    };
    mat.write(std::path::Path::new("."), "material").unwrap();
    metal.save(format!("material_metal_{suffix}.png")).unwrap();
    steel_preview::render(size as u32, &suffix);
}
