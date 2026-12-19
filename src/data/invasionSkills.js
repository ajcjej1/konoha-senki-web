import { withSkillChoreography } from './skillChoreography.js';

function attack(name, range, chakraCost, power, desc, options = {}) {
  return {name, category:'ninjutsu', range, chakraCost, power, hits:1, accuracy:95,
    tags:[{label:'忍',cls:'white'},{label:'攻',cls:'yellow'}], trainable:false, desc, ...options};
}

export const invasionSkills = withSkillChoreography({
  fire_dragon_flame:attack('火遁·火龙炎弹',4,3,42,'火龙沿直线贯穿敌阵。巨木会截住火线，每发烧去40耐久。',
    {lineOnly:true,pierceLine:true,requiresLineOfSight:true,effect:'fire',projectileStyle:'fire',treeDamage:40}),
  shuriken_shadow:attack('手里剑影分身',3,2,20,'朝目标方向放出三排扇形手里剑。每位暴露的敌人可被击中两段，巨木和土墙遮挡射线。',
    {hits:2,aoeShape:'fan',effect:'projectile',requiresLineOfSight:true}),
  earth_wall:attack('土遁·土流壁',1,2,0,'在邻格升起土墙，封住双方的移动和视线两个回合。', {wallPlacement:true}),
  adamant_staff:attack('通灵·金刚如意棒',2,0,30,'以两格直线棒击破木。日斩须与同侧存活的猿魔邻接，猿魔自己可直接出棒。',
    {lineOnly:true,requiresLineOfSight:true,treeDamage:80,effect:'heavy'}),
  reaper_seal:attack('尸鬼封尽',1,0,35,'邻接封印体力不高于35%的先代。两印齐后，封住体力不高于25%的大蛇丸双手。', {effect:'support'}),
  wood_emergence:attack('木遁·树界降诞',4,3,22,'以根系束缚对手；屋顶的根须下一轮长成遮挡视线与通路的巨木。', {bindTurns:1,requiresLineOfSight:true}),
  wood_palm:attack('木遁·重掌',1,0,23,'以木遁强化掌击，近距离压迫对手。',{category:'taijutsu',effect:'heavy'}),
  water_wall:attack('水遁·水阵壁',0,2,0,'在身前凝起水壁，提高防御，抵消下一次火龙炎弹，并以水击反伤施术者。',
    {category:'self_buff',defenseUpPct:.25,buffTurns:1}),
  water_dragon:attack('水遁·水龙弹',4,3,36,'水龙沿视线扑向对手。树干、土墙与岩块均可遮蔽水龙。',
    {requiresLineOfSight:true,effect:'projectile',projectileStyle:'water'}),
  darkness:attack('幻术·黑暗行之术',4,3,0,'遮蔽远处目标。直至下一轮行动结束，目标视距降至两格，远攻命中降低20。',
    {requiresLineOfSight:true,effect:'support'}),
  enma_claw:attack('猿魔·近身抓击',1,0,27,'猿魔挥爪近身攻击。',{category:'taijutsu',effect:'heavy'}),
  enma_guard:attack('猿魔·护主',0,1,0,'猿魔护身；在屋顶与日斩相邻时，可替他分担下一击40%的伤害。',
    {category:'self_buff',defenseUpPct:.30,buffTurns:2}),
  chakra_blades:attack('飞燕·查克拉双刀',2,1,25,'延长双刀的查克拉刃，连续两次斩击。',{hits:2,category:'taijutsu'}),
  ash_cloud:attack('火遁·灰积烧',3,3,34,'从岸边吐出火灰，点燃目标附近的十字区域。',{aoeShape:'cross5',requiresLineOfSight:true,effect:'fire'}),
  tree_bind:attack('魔幻·树缚杀',3,2,16,'令视线内的目标陷入树木缠身的幻象，束缚一回合。',{bindTurns:1,requiresLineOfSight:true}),
  kusanagi:attack('草薙剑',2,0,25,'延长剑身，沿直线刺击对手。',{lineOnly:true,category:'taijutsu'}),
});
