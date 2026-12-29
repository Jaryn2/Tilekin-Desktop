/// In Create, load Terrain.json as a struct and store the tilemap element ID.
/// In Step, call tilekin_update(tilemap_id, data, current_time).
function tilekin_update(_map, _data, _ms) {
    var _length = array_length(_data.timeline);
    for (var _i = 0; _i < array_length(_data.ids); ++_i) {
        var _f = floor(_ms * _data.speeds[_i] * 0.001 + _data.offsets[_i]) mod _length;
        var _tile = 1 + _data.ids[_i] + 64 * _data.timeline[_f];
        tilemap_set(_map, _tile, _i mod _data.w, _i div _data.w);
    }
}
function tilekin_neighbor(_data, _mask) {
    return 1 + _data.lookup[_mask & 255];
}
