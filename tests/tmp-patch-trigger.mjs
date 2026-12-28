// 一次性补丁: 把「持有型伤害增伤」被动从 on_hit 改到 on_before_hit (R17)。
// 依据 (逐字原文, 见 wiki-cache/44770-liangxiu.md):
//   1041101 良秀  「若自身带有脚力【卯】，则使自身造成的伤害+5%」
//                 「若目标带有咒杀【迅捷】，则使自身造成的伤害+5%」
//   1111201 奥提斯「若自身带有脚力【卯】且目标带有咒杀【迅捷】，则自身每带有1层[脚力【卯】]，使自身造成的伤害+5%(最多+15%)」
//   1021202 浮士德「若自身的速度值高于目标，则每高于目标1点，使自身造成的伤害+2%(最多+10%)」
// 三条都是 trigger=持有 的**持续增伤**, 不是"命中时"才结算。
import fs from 'node:fs';
const p = 'js/core_logic.js';
let s = fs.readFileSync(p, 'utf8');
const before = s;
const HIT = "trigger:'on_hit',action:'mod_damage_mult'";
let n = 0;
s = s.split(HIT).join("trigger:'on_before_hit',action:'mod_damage_mult'");
n = (before.split(HIT).length - 1);
fs.writeFileSync(p, s);
console.log('replaced ' + n + ' 处 on_hit→on_before_hit (mod_damage_mult 被动)');
