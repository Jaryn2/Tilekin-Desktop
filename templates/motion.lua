-- Add Terrain.json as a custom resource, or use the generated terrain_data.lua module.
local data = require("terrain_data")
function init(self)
 self.clock = 0
 self.last = {}
end
function update(self,dt)
 self.clock = self.clock + dt
 for i,k in ipairs(data.ids) do
  local frame = data.timeline[1+math.floor(self.clock*data.speeds[i]+data.offsets[i])%#data.timeline]
  if self.last[i] ~= frame then
   tilemap.set_tile("#terrain","ground",(i-1)%data.w+1,data.h-math.floor((i-1)/data.w),1+k+64*frame)
   self.last[i]=frame
  end
 end
end
