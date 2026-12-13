use eframe::egui::{self, ColorImage, IconData, TextureHandle, Ui};
use std::sync::OnceLock;

pub const APP_NAME: &str = if cfg!(feature = "silas") { "Silas" } else { "Huskbot" };

pub fn icon() -> IconData {
    static ICON: OnceLock<IconData> = OnceLock::new();
    ICON.get_or_init(|| eframe::icon_data::from_png_bytes(include_bytes!("../assets/huskbot.png"))
        .expect("invalid bundled app icon")).clone()
}

pub fn show(ui: &mut Ui, size: f32) {
    let id = egui::Id::new("huskbot-brand-texture");
    let texture = ui.ctx().data(|d| d.get_temp::<TextureHandle>(id)).unwrap_or_else(|| {
        let image = icon();
        let pixels = ColorImage::from_rgba_unmultiplied(
            [image.width as usize, image.height as usize], &image.rgba,
        );
        let texture = ui.ctx().load_texture(APP_NAME, pixels, egui::TextureOptions::LINEAR);
        ui.ctx().data_mut(|d| d.insert_temp(id, texture.clone()));
        texture
    });
    ui.image((texture.id(), egui::Vec2::splat(size)));
}
