use bevy::prelude::*;
#[derive(serde::Deserialize, Resource)]
struct Terrain {
    size: u32,
    w: usize,
    frames: u32,
    ids: Vec<usize>,
    offsets: Vec<usize>,
    pauses: Vec<usize>,
    speeds: Vec<f32>,
    timeline: Vec<usize>,
}
#[derive(Component)]
struct Cell(usize);
fn main() {
    let data: Terrain = serde_json::from_str(include_str!("../Terrain.json")).unwrap();
    App::new()
        .insert_resource(data)
        .add_plugins(DefaultPlugins.set(ImagePlugin::default_nearest()))
        .add_systems(Startup, setup)
        .add_systems(Update, animate)
        .run();
}
fn setup(
    mut commands: Commands,
    assets: Res<AssetServer>,
    mut layouts: ResMut<Assets<TextureAtlasLayout>>,
    data: Res<Terrain>,
) {
    commands.spawn(Camera2d);
    let layout = layouts.add(TextureAtlasLayout::from_grid(
        UVec2::splat(data.size),
        8,
        8 * data.frames,
        None,
        None,
    ));
    let image: Handle<Image> = assets.load("Atlas.png");
    for (i, k) in data.ids.iter().enumerate() {
        let x = (i % data.w) as f32 - (data.w - 1) as f32 * 0.5;
        let y = (data.ids.len() / data.w - 1) as f32 * 0.5 - (i / data.w) as f32;
        commands.spawn((
            Sprite::from_atlas_image(
                image.clone(),
                TextureAtlas {
                    layout: layout.clone(),
                    index: *k,
                },
            ),
            Transform::from_xyz(x * data.size as f32, y * data.size as f32, 0.),
            Cell(i),
        ));
    }
}
fn animate(clock: Res<Time>, data: Res<Terrain>, mut cells: Query<(&Cell, &mut Sprite)>) {
    for (cell, mut s) in &mut cells {
        let i = cell.0;
        let n = data.timeline.len();
        let pos = (clock.elapsed_secs() * data.speeds[i]) as usize % (n + data.pauses[i]);
        let tick = pos.min(n - 1) + data.offsets[i];
        if let Some(a) = s.texture_atlas.as_mut() {
            a.index = data.ids[i] + 64 * data.timeline[tick % data.timeline.len()];
        }
    }
}
