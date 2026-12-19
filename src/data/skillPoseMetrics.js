// Source-pixel measurements for the late campaign action sheets.
export const SKILL_POSES = {
  "hiruzen": {"spit":[0,39,64,19,64,21,10,14,17,32,19,35,26,24,34],"slam":[41,42,64,20,64,19,24,17,17,32,33,29,61,20,48],"staff":[85,74,64,18,64,17,10,15,17,29,19,43,35,21,34],"reaper":[161,31,64,16,64,9,10,14,17,20,19,23,26,13,34]},
  "enma": {"claw":[0,70,64,26,64,23,10,21,17,40,19,66,31,37,34],"roar":[72,53,64,30,64,18,8,19,17,33,17,36,24,26,32],"transform":[127,51,64,28,64,10,24,31,17,34,33,36,61,26,48]},
  "hashirama": {"woodSeal":[0,32,64,16,64,10,9,13,17,20,18,23,25,16,33],"palm":[34,45,64,18,64,12,9,14,17,23,18,41,30,21,33]},
  "tobirama": {"waterWall":[0,49,64,16,64,15,9,14,17,26,18,45,30,27,33],"waterDragon":[51,38,64,16,64,16,9,16,17,29,18,32,25,18,33],"darkness":[91,30,64,14,64,9,9,13,17,19,18,22,25,13,33]},
  "asuma": {"chakraBlades":[0,68,64,21,64,23,9,22,17,40,18,49,42,33,33],"ashCloud":[70,36,64,18,64,19,9,13,17,29,18,32,25,21,33]},
  "kurenai": {"singleSeal":[0,29,64,12,64,8,10,14,17,19,19,22,26,14,34],"treeBind":[31,33,64,16,64,8,10,14,17,19,19,22,26,16,34],"sidestep":[66,47,64,6,64,16,12,23,17,34,21,30,43,19,36]},
};
export const ACTION_SHEETS = {
  "hiruzen": "./assets/art/models/actions-hiruzen.png?v=b0c129505aeb",
  "enma": "./assets/art/models/actions-enma.png?v=5b7c6fb2ef2a",
  "hashirama": "./assets/art/models/actions-hashirama.png?v=fb2e32748f5e",
  "tobirama": "./assets/art/models/actions-tobirama.png?v=1eb5cbf28253",
  "asuma": "./assets/art/models/actions-asuma.png?v=48541c0f3a4b",
  "kurenai": "./assets/art/models/actions-kurenai.png?v=9ab960d19972",
};
export const ACTION_ANATOMY = {
  "hiruzen": {"spit":["action",10,27,15,33,64],"slam":["crouch",24,41,11,29,64],"staff":["action",10,27,12,30,64],"reaper":["action",10,27,4,22,64]},
  "enma": {"claw":["action",10,27,28,46,64],"roar":["action",8,25,17,35,64],"transform":["crouch",24,41,17,35,64]},
  "hashirama": {"woodSeal":["action",9,26,7,25,64],"palm":["action",9,26,12,30,64]},
  "tobirama": {"waterWall":["action",9,26,18,36,64],"waterDragon":["action",9,26,9,27,64],"darkness":["action",9,26,4,22,64]},
  "asuma": {"chakraBlades":["action",9,26,24,42,64],"ashCloud":["action",9,26,12,30,64]},
  "kurenai": {"singleSeal":["action",10,27,5,23,64],"treeBind":["action",10,27,7,25,64],"sidestep":["action",12,29,10,28,64]},
};
export const ACTION_ENDPOINTS = {
  "hiruzen": {"spit":{"mouth":[34,23]},"staff":{"tip":[71,34]}},
  "enma": {"claw":{"tip":[67,30]},"roar":{"mouth":[35,21]}},
  "hashirama": {},
  "tobirama": {"waterWall":{"mouth":[28,22]},"waterDragon":{"mouth":[31,22]}},
  "asuma": {"chakraBlades":{"tip":[65,41]},"ashCloud":{"mouth":[31,22]}},
  "kurenai": {},
};
