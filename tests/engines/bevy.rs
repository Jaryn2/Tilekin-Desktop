// Append to the exported four-frame demo in a temporary project.
#[test]
fn playback() {
    let mut data: Terrain = serde_json::from_str(include_str!("../Terrain.json")).unwrap();
    assert_eq!(data.timeline, [0, 1, 2, 3]);
    let ids = data.ids.clone();
    data.speeds[..2].copy_from_slice(&[1., 0.]);
    data.pauses[0] = 2;
    data.offsets[..2].copy_from_slice(&[1, 0]);
    let mut app = App::new();
    app.insert_resource(data)
        .insert_resource(Time::<()>::default())
        .add_systems(Update, animate);
    let entities = [0, 1].map(|i| {
        app.world_mut()
            .spawn((
                Cell(i),
                Sprite::from_atlas_image(Handle::default(), TextureAtlas::default()),
            ))
            .id()
    });
    for frame in [1, 2, 3, 0, 0, 0, 1, 2] {
        app.update();
        let index = |i: usize| {
            app.world()
                .get::<Sprite>(entities[i])
                .unwrap()
                .texture_atlas
                .as_ref()
                .unwrap()
                .index
        };
        assert_eq!(index(0), ids[0] + 64 * frame);
        assert_eq!(index(1), ids[1]);
        app.world_mut()
            .resource_mut::<Time>()
            .advance_by(std::time::Duration::from_secs(1));
    }
}
