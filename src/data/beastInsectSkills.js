// Chapter numbers are the player's displayed story progression.
export const beastInsectTimeline = {
  8:[[40,'four_legs','beast_clone','tunneling_fang','fang_over_fang'],[57,'dynamic_mark'],[61,'two_headed_wolf']],
  9:[[37,'substitute','blink','parasitic_insects','insect_double','female_insect_trace','insect_plug','insect_sphere']],
};
const self=(name,chakraCost,desc)=>({name,chakraCost,desc,category:'self_buff',range:0,power:0,effect:'disguise',tags:[{label:'忍',cls:'white'},{label:'效',cls:'yellow'}]});
const insect=(name,chakraCost,power,desc,extra={})=>({name,chakraCost,power,desc,category:'ninjutsu',range:3,accuracy:96,hits:1,effect:'projectile',projectileStyle:'insects',tags:[{label:'忍',cls:'white'},{label:'虫',cls:'yellow'}],...extra});
export const beastInsectSkills={
  four_legs:self('四脚之术',1,'查克拉聚于四肢。俯身三回合，攻击提高25%，移动增加一格。'),
  beast_clone:self('兽人分身',2,'赤丸来到牙身边，变为牙的模样。可独立行动，并与牙使出牙通牙。'),
  two_headed_wolf:self('犬冢流人兽混合变身·双头狼',2,'牙与赤丸合为一头巨狼，持续三回合。巨狼可以撕咬、发动牙狼牙，或主动解除。'),
  release_wolf:self('解除双头狼',0,'恢复牙的外形，赤丸回到身边的空格。'),
  wolf_bite:{name:'巨狼撕咬',desc:'巨狼以双口撕咬邻格对手。',basicAction:true,category:'taijutsu',range:1,chakraCost:0,power:18,hits:2,accuracy:95,effect:'heavy',tags:[{label:'体',cls:'white'}]},
  dynamic_mark:insect('动态标记',1,0,'赤丸留下气味，识破伪装，降低闪避三回合。牙通牙和牙狼牙追踪气味必中并增强伤害。',{projectileStyle:'water',sureHit:true}),
  female_insect_trace:insect('寄坏虫·雌虫追踪',1,0,'种下雌虫，显出本体与傀儡线，降低闪避三回合。后续虫术伤害提高，并额外吸取一点查克拉。',{sureHit:true}),
  insect_plug:insect('寄坏虫·虫塞',2,13,'下一回合封住忍术和傀儡操控。仍可使用的耗查招式额外消耗一点查克拉；查克拉不足以支付额外消耗时反噬八点体力。'),
  insect_sphere:insect('秘术·虫玉',3,22,'虫群包围十字五格，吸取两点查克拉并使目标两回合内防御降低25%。',{aoeShape:'cross5',chakraDrain:2,defenseDownPct:.25,debuffTurns:2}),
};
