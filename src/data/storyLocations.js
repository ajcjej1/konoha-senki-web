export const EXAM_STORY_LOCATIONS = [
  { id:'roof', name:'会场屋顶', region:'konoha', x:102, y:57, first:161, last:161 },
  { id:'waterway', name:'木叶水道', region:'konoha', x:68, y:83, first:162, last:162 },
  { id:'tower', name:'中央塔预选场', region:'forest', x:108, y:71, first:47, last:53 },
  { id:'training', name:'村外修行场', region:'konoha', x:39, y:100, first:54, last:54 },
  { id:'finals', name:'正式赛场', region:'konoha', x:89, y:79, first:55, last:57 },
  { id:'pursuit', name:'村外追击路', region:'konoha', x:124, y:52, first:58, last:59 },
  { id:'road', name:'短册街与修行路', region:'konoha', x:52, y:65, first:63, last:66 },
  { id:'hospital', name:'医院与村口', region:'konoha', x:112, y:98, first:67, last:68 },
  { id:'sound', name:'音忍追击路', region:'forest', x:72, y:46, first:69, last:73 },
  { id:'bone', name:'骨林', region:'forest', x:43, y:102, first:74, last:75 },
  { id:'valley', name:'终末之谷', region:'forest', x:130, y:110, first:76, last:77 },
  { id:'woods', name:'林间决战', region:'konoha', x:74, y:33, first:60, last:62 },
];

export function examStoryLocation(stageId) {
  return EXAM_STORY_LOCATIONS.find(place => place.first <= stageId && stageId <= place.last);
}
