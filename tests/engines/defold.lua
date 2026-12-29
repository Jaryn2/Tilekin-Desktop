-- Append to a disposable copy of motion.script. Exercise live tile writes and reads.
local animate = update
function update(self, dt)
    if self.test then return end
    self.test = true
    data.speeds[1], data.pauses[1], data.offsets[1] = 1, 2, 1
    data.speeds[2], data.offsets[2] = 0, 0
    for i, f in ipairs({1,2,3,0,0,0,1,2}) do
        animate(self, i == 1 and 0 or 1)
        assert(tilemap.get_tile("#terrain","ground",1,data.h) == 1+data.ids[1]+64*f, "animation tick "..i)
        assert(tilemap.get_tile("#terrain","ground",2,data.h) == 1+data.ids[2], "inactive tile")
    end
    print("DEFOLD_PLAYBACK_OK")
    sys.exit(0)
end
