extends SceneTree
func _init():
 var t=load("res://Terrain.tres")
 var s=t.get_source(0)
 if s.get_tiles_count()!=64 or s.get_tile_animation_frames_count(Vector2i(1,2))!=4 or s.get_tile_data(Vector2i(1,1),0).terrain!=0:
  quit(1)
  return
 var l=TileMapLayer.new()
 l.set_script(load("res://Terrain.gd"))
 l._ready()
 print("GODOT_STUDIO_OK ",s.get_tiles_count()," ",l.get_used_cells().size()," ",s.get_tile_texture_region(Vector2i(1,2),3))
 var ok=l.get_used_cells().size()==108
 l.free()
 quit(0 if ok else 1)
