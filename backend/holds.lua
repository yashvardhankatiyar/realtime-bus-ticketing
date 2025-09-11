-- holds.lua (example)
-- KEYS[1] = redis hash key for seats (e.g., "trip:...:seats")
-- ARGV[1] = JSON array of seatIds
-- ARGV[2] = holderId
-- ARGV[3] = ttlSeconds
local cjson = cjson
local key = KEYS[1]
local seatIds = cjson.decode(ARGV[1])
local holderId = ARGV[2]
local ttl = tonumber(ARGV[3])

for i=1,#seatIds do
  local sid = seatIds[i]
  local raw = redis.call("HGET", key, sid)
  if not raw then
    return 0
  end
  local parsed = cjson.decode(raw)
  if parsed.status ~= "available" then
    return 0
  end
end

local now = redis.call("TIME")
local now_ms = tonumber(now[1]) * 1000 + math.floor(tonumber(now[2]) / 1000)
local expires = now_ms
if ttl then expires = now_ms + ttl * 1000 end

for i=1,#seatIds do
  local sid = seatIds[i]
  local raw = redis.call("HGET", key, sid)
  local parsed = cjson.decode(raw)
  parsed.status = "held"
  parsed.holderId = holderId
  parsed.holdExpiresAt = expires
  redis.call("HSET", key, sid, cjson.encode(parsed))
end

return 1
