// ★ 三栏舞台化：战斗场面（SD 小人对峙）+ 罪孽资源左右分栏（2026-11-08）
// 本文件不修改任何现有 js 文件本体：
//   - 覆盖 editor_system.js 挂在 window 上的 updateSinResourceDisplay（罪孽条拆进左右栏）
//   - 战斗场面通过 MutationObserver 监听 #ally-team-units / #enemy-team-units 自动刷新
(function () {
    'use strict';

    var SIN_NAMES  = { wrath: '愤', lust: '色', sloth: '怠', gluttony: '暴', gloom: '郁', pride: '傲', envy: '嫉' };
    var SIN_COLORS = { wrath: '#E23B2E', lust: '#F2A03C', sloth: '#F5E13A', gluttony: '#7DA24E',
                       gloom: '#2FA8E0', pride: '#6A7BE8', envy: '#C04FE0' };
    // 罪孽图标（来源 art/sin_logo，已复制为 assets/sin/*.png）
    var SIN_ICONS  = {
        wrath: 'assets/official/core/sin_logo/暴怒logo.png',       lust: 'assets/official/core/sin_logo/色欲logo.png',
        sloth: 'assets/official/core/sin_logo/怠惰logo.png',       gluttony: 'assets/official/core/sin_logo/暴食logo.png',
        gloom: 'assets/official/core/sin_logo/忧郁logo.png',       pride: 'assets/official/core/sin_logo/傲慢logo.png',
        envy: 'assets/official/core/sin_logo/嫉妒logo.png'
    };

    // ---- SD 小人索引（2026-11-08）：唯一来源 art/chibi（站姿 Q 版），键=officialId ----
    // 说明：official-assets.js 的 sd_chibi 是战斗动态姿态，按用户裁定不作为页面 SD；assets/sd-extra 弃用。
    var CHIBI_INDEX = {
    '10101': 'art/chibi/10101_YiSang_BaseAppearance.png',
    '10102': 'art/chibi/10102_YiSang_7Appearance.png',
    '10103': 'art/chibi/10103_Yisang_SwordGroupAppearance.png',
    '10104': 'art/chibi/10104_YiSang_SpicebushFlowerAppearance.png',
    '10105': 'art/chibi/10105_Yisang_RainAppearance.png',
    '10106': 'art/chibi/10106_Yisang_WCorpAppearance.png',
    '10107': 'art/chibi/10107_Yisang_StarbuckAppearance.png',
    '10108': 'art/chibi/10108_YiSang_DieciAppearance.png',
    '10109': 'art/chibi/10109_Yisang_RingFingerAppearance.png',
    '10110': 'art/chibi/10110_Yisang_DeadButterflyAppearance.png',
    '10111': 'art/chibi/10111_Yisang_FairyLanternAppearance.png',
    '10112': 'art/chibi/10112_Yisang_LiuAppearance.png',
    '10113': 'art/chibi/10113_YiSang_DerSchutzeAppearance.png',
    '10114': 'art/chibi/10114_Yisang_Heishou_WuAppearance.png',
    '10115': 'art/chibi/10115_YiSang_Index_FatherAppearance.png',
    '10116': 'art/chibi/10116_Yisang_LostPassangerAppearance.png',
    '10201': 'art/chibi/10201_Faust_BaseAppearance.png',
    '10203': 'art/chibi/10203_Faust_YuriAppearance.png',
    '10205': 'art/chibi/10205_Faust_ZweiAppearance.png',
    '10206': 'art/chibi/10206_Faust_SevenAppearance.png',
    '10207': 'art/chibi/10207_Faust_ForsakenMurderer_LOBAppearance.png',
    '10208': 'art/chibi/10208_Faust_SwordGroupAppearance.png',
    '10209': 'art/chibi/10209_Faust_ButlerAppearance.png',
    '10210': 'art/chibi/10210_Faust_CyborgFixerAppearance.png',
    '10211': 'art/chibi/10211_Faust_FireMothAppearance.png',
    '10212': 'art/chibi/10212_Faust_Heishou_JaroAppearance.png',
    '10213': 'art/chibi/10213_Faust_Shi_EastAppearance.png',
    '10214': 'art/chibi/10214_Faust_IndexFinger_ProselyteAppearance.png',
    '10215': 'art/chibi/10215_Faust_Ring_DiscipleAppearance.png',
    '10216': 'art/chibi/10216_Faust_YunaAppearance.png',
    '10301': 'art/chibi/10301_Donquixote_BaseAppearance.png',
    '10304': 'art/chibi/10304_Donquixote_NCorpAppearance.png',
    '10305': 'art/chibi/10305_Donquixote_CinqAppearance.png',
    '10306': 'art/chibi/10306_Donquixote_MiddleFingerAppearance.png',
    '10307': 'art/chibi/10307_Donquixote_MeatLanternAppearance.png',
    '10308': 'art/chibi/10308_Donquixote_SwordGroupAppearance.png',
    '10309': 'art/chibi/10309_Donquixote_TCorpAppearance.png',
    '10310': 'art/chibi/10310_Donquixote_DarkSanchoAppearance.png',
    '10311': 'art/chibi/10311_Donquixote_Cinq_EastAppearance.png',
    '10312': 'art/chibi/10312_Donquixote_HatredAppearance.png',
    '10313': 'art/chibi/10313_Donquixote_Heishou_WeiAppearance.png',
    '10314': 'art/chibi/10314_Donquixote_Index_DiscipleAppearance.png',
    '10315': 'art/chibi/10315_Donquixote_LeNoir_CaptainAppearance.png',
    '10401': 'art/chibi/10401_Ryoshu_BaseAppearance.png',
    '10403': 'art/chibi/10403_Ryoshu_BlackCloudAppearance.png',
    '10405': 'art/chibi/10405_Ryoshu_WCorpAppearance.png',
    '10406': 'art/chibi/10406_Ryoshu_LCCBAppearance.png',
    '10407': 'art/chibi/10407_Ryoshu_LiuAppearance.png',
    '10408': 'art/chibi/10408_Ryoshu_NellyAppearance.png',
    '10409': 'art/chibi/10409_Ryoshu_YuroAppearance.png',
    '10410': 'art/chibi/10410_Ryoshu_SpiderBudAppearance.png',
    '10411': 'art/chibi/10411_Ryoshu_BlackHand_MaoAppearance.png',
    '10412': 'art/chibi/10412_Ryoshu_JiahuanAppearance.png',
    '10413': 'art/chibi/10413_Ryoshu_LindaiyuAppearance.png',
    '10414': 'art/chibi/10414_Ryoshu_AriuneAppearance.png',
    '10415': 'art/chibi/10415_Ryoshu_Pinky_FatherAppearance.png',
    '10416': 'art/chibi/10416_Ryoshu_LeNoirAppearance.png',
    '10503': 'art/chibi/10503_Meursault_WCorpAppearance.png',
    '10504': 'art/chibi/10504_Meursault_NCorpGuidoAppearance.png',
    '10505': 'art/chibi/10505_Meursault_HammerFixerAppearance.png',
    '10506': 'art/chibi/10506_Meursault_RCorpAppearance.png',
    '10507': 'art/chibi/10507_Meursault_MiddleFingerAppearance.png',
    '10508': 'art/chibi/10508_Meursault_KimSatGatAppearance.png',
    '10509': 'art/chibi/10509_Meursault_DeadrabbitsAppearance.png',
    '10510': 'art/chibi/10510_Meursault_DieciAppearance.png',
    '10511': 'art/chibi/10511_Meursault_CinqAppearance.png',
    '10512': 'art/chibi/10512_Meursault_LeiHengAppearance.png',
    '10513': 'art/chibi/10513_Meursault_CassettiAppearance.png',
    '10514': 'art/chibi/10514_Meursault_HornetAppearance.png',
    '10515': 'art/chibi/10515_Meursault_RingFinger_Fauvism_BearAppearance.png',
    '10601': 'art/chibi/10601_Honglu_BaseAppearance.png',
    '10602': 'art/chibi/10602_Honglu_BlackCloudAppearance.png',
    '10603': 'art/chibi/10603_Honglu_ConconAppearance.png',
    '10604': 'art/chibi/10604_Honglu_LiuAssoAppearance.png',
    '10605': 'art/chibi/10605_Honglu_KsuitAppearance.png',
    '10606': 'art/chibi/10606_Honglu_WCorpAppearance.png',
    '10607': 'art/chibi/10607_Honglu_TaeinAppearance.png',
    '10608': 'art/chibi/10608_Honglu_Dieci_Appearance.png',
    '10609': 'art/chibi/10609_Honglu_YurodivyAppearance.png',
    '10610': 'art/chibi/10610_Honglu_BloodfiendHunterAppearance.png',
    '10611': 'art/chibi/10611_Honglu_FullStopAppearance.png',
    '10612': 'art/chibi/10612_Honglu_RCorpAppearance.png',
    '10613': 'art/chibi/10613_Honglu_JiaqiuAppearance.png',
    '10614': 'art/chibi/10614_Honglu_RingFinger_FatherAppearance.png',
    '10615': 'art/chibi/10615_Honglu_Scorp_SlaveHunterAppearance.png',
    '10701': 'art/chibi/10701_Heathclif_BaseAppearance.png',
    '10706': 'art/chibi/10706_Heathclif_SevenAppearance.png',
    '10707': 'art/chibi/10707_Heathclif_QueequegAppearance.png',
    '10708': 'art/chibi/10708_Heathcliff_OufiAppearance.png',
    '10710': 'art/chibi/10710_Heathclif_WHuntAppearance.png',
    '10711': 'art/chibi/10711_Heathcliff_TamakiAppearance.png',
    '10712': 'art/chibi/10712_Heathclif_KurokumoAppearance.png',
    '10713': 'art/chibi/10713_Heathclif_WCorpAppearance.png',
    '10714': 'art/chibi/10714_Heathcliff_Heishou_YouAppearance.png',
    '10716': 'art/chibi/10716_Heathcliff_Thumb_DiscipleAppearance.png',
    '10801': 'art/chibi/10801_Ishmael_BaseAppearance.png',
    '10805': 'art/chibi/10805_Ishmeal_FairyAppearance.png',
    '10806': 'art/chibi/10806_Ishmael_LiuAppearance.png',
    '10807': 'art/chibi/10807_Ishmael_molarAppearance.png',
    '10808': 'art/chibi/10808_Ishmael_AhabAppearance.png',
    '10809': 'art/chibi/10809_Ishmael_MaidAppearance.png',
    '10810': 'art/chibi/10810_Ishmael_ZweiAppearance.png',
    '10811': 'art/chibi/10811_Ishmael_kurokumoAppearance.png',
    '10812': 'art/chibi/10812_Ishmael_JiashichunAppearance.png',
    '10813': 'art/chibi/10813_Ishmael_HanafudaAppearance.png',
    '10814': 'art/chibi/10814_Ishmael_MiddleFinger_DiscipleAppearacne.png',
    '10815': 'art/chibi/10815_Ishmael_LCD_AengduAppearance.png',
    '10904': 'art/chibi/10904_Rodion_NCorpAppearance.png',
    '10905': 'art/chibi/10905_Rodion_EliteFixerAppearance.png',
    '10906': 'art/chibi/10906_Rodion_ZweiAppearance.png',
    '10907': 'art/chibi/10907_Rodion_DieciAppearance.png',
    '10908': 'art/chibi/10908_Rodion_LiuAppearance.png',
    '10909': 'art/chibi/10909_Rodion_TCorpAppearance.png',
    '10910': 'art/chibi/10910_Rodion_DevyatAppearance.png',
    '10911': 'art/chibi/10911_Rodion_DulcineaAppearance.png',
    '10912': 'art/chibi/10912_Rodion_Heishou_SiAppearance.png',
    '10913': 'art/chibi/10913_Rodion_KnightOfDespairAppearance.png',
    '10914': 'art/chibi/10914_Rodion_RCorpAppearance.png',
    '10915': 'art/chibi/10915_Rodion_RingFinger_FauvismeDocentAppearance.png',
    '10916': 'art/chibi/10916_Rodion_Thumb_FatherAppearance.png',
    '11001': 'art/chibi/11001_Sinclair_BaseAppearance.png',
    '11003': 'art/chibi/11003_Sinclair_ZweiAppearance.png',
    '11005': 'art/chibi/11005_Sinclair_NCorpAppearance.png',
    '11006': 'art/chibi/11006_Sinclair_TalismanAppearance.png',
    '11007': 'art/chibi/11007_Sinclair_WorkshopWorkerAppearance.png',
    '11008': 'art/chibi/11008_Sinclair_CinqAppearance.png',
    '11009': 'art/chibi/11009_Sinclair_PhilipAppearance.png',
    '11010': 'art/chibi/11010_Sinclair_Zwei_WestAppearance.png',
    '11011': 'art/chibi/11011_Sinclair_DevyatAppearance.png',
    '11012': 'art/chibi/11012_Sinclair_MiddleAppearance.png',
    '11013': 'art/chibi/11013_Sinclair_Thumb_SoldatoAppearance.png',
    '11014': 'art/chibi/11014_Sinclair_Heishou_YouAppearance.png',
    '11015': 'art/chibi/11015_Sinclair_PinkyFinger_DiscipleAppearance.png',
    '11101': 'art/chibi/11101_Outis_BaseAppearance.png',
    '11103': 'art/chibi/11103_Outis_GCorpAppearance.png',
    '11104': 'art/chibi/11104_Outis_SevenAssoAppearance.png',
    '11105': 'art/chibi/11105_Outis_OlgaAppearance.png',
    '11106': 'art/chibi/11106_Outis_CinqAppearance.png',
    '11107': 'art/chibi/11107_Outis_DerFreischutzAppearance.png',
    '11108': 'art/chibi/11108_Outis_JosephineAppearance.png',
    '11109': 'art/chibi/11109_Outis_RingFingerAppearance.png',
    '11110': 'art/chibi/11110_Outis_WCorpAppearance.png',
    '11111': 'art/chibi/11111_Outis_BarberAppearance.png',
    '11112': 'art/chibi/11112_Outis_BlackHand_MaoAppearance.png',
    '11113': 'art/chibi/11113_Outis_Tcorp_ThirdAppearance.png',
    '11114': 'art/chibi/11114_Outis_LCAAppearance.png',
    '11115': 'art/chibi/11115_Outis_Middle_FatherAppearance.png',
    '11201': 'art/chibi/11201_Gregor_BaseAppearance.png',
    '11202': 'art/chibi/11202_Gregor_LiuAssoAppearance.png',
    '11203': 'art/chibi/11203_Gregor_TommyAppearance.png',
    '11205': 'art/chibi/11205_Gregor_ChainsawFixerAppearance.png',
    '11206': 'art/chibi/11206_Gregor_ZweiAppearance.png',
    '11207': 'art/chibi/11207_Gregor_SmeeAppearance.png',
    '11208': 'art/chibi/11208_Gregor_KurokumoAppearance.png',
    '11209': 'art/chibi/11209_Gregor_LintonAppearance.png',
    '11210': 'art/chibi/11210_Gregor_PriestAppearance.png',
    '11211': 'art/chibi/11211_Gregor_FirePunchAppearance.png',
    '11212': 'art/chibi/11212_Gregor_Heishou_SiAppearance.png',
    '11213': 'art/chibi/11213_Gregor_AllenAppearance.png',
    '11214': 'art/chibi/11214_Gregor_BigBird_LampAppearance.png',
    '11215': 'art/chibi/11215_Gregor_ElectricCentipedeAppearacne.png',
    '11216': 'art/chibi/11216_Gregor_SalvadorAppearance.png',
    };

    // Resolve legacy artwork without changing officialId, database merging or save keys.
    function figureId(unit) {
        if (unit?.officialId != null) return String(unit.officialId);
        return unit?.name === '罗佳 泪锋之剑 EGO' ? '10913' : '';
    }
    window.officialSdOf = function (unit) {
        const id = figureId(unit);
        return Object.hasOwn(CHIBI_INDEX, id) ? CHIBI_INDEX[id] : '';
    };
    function figurePortrait(unit) {
        if (unit?.portrait) return unit.portrait;
        // The 10616 SD atlas thumbnail contains only a light effect.
        if (figureId(unit) === '10616') return 'assets/official/core/art/10616_normal_profile.webp';
        return window.officialPortraitOf?.(unit);
    }

    function buildPips(pool) {
        return Object.keys(SIN_NAMES).map(function (id) {
            var val = (pool && pool[id]) || 0;
            return '<span class="sin-pip' + (val === 0 ? ' zero' : '') + '" style="color:' + SIN_COLORS[id] + ';" title="' + SIN_NAMES[id] + '">'
                 + '<img src="' + SIN_ICONS[id] + '" class="sin-icon" alt="' + SIN_NAMES[id] + '">'
                 + val + '</span>';
        }).join('');
    }

    // ---- 罪孽资源：原顶部一条横 bar → 左右栏各一条（复用 .sin-bar / .sin-pip 现有样式） ----
    window.updateSinResourceDisplay = function () {
        var allyBar  = document.getElementById('ally-sin-bar');
        var enemyBar = document.getElementById('enemy-sin-bar');
        if (!allyBar || !enemyBar) return;
        if (!window.battleGlobals) {
            allyBar.style.display = 'none';
            enemyBar.style.display = 'none';
            return;
        }
        allyBar.innerHTML  = '<span class="sin-side-label">我方</span>'
                           + buildPips(window.battleGlobals.allySinResources);
        enemyBar.innerHTML = '<span class="sin-side-label">敌方</span>'
                           + buildPips(window.battleGlobals.enemySinResources);
        allyBar.style.display = 'flex';
        enemyBar.style.display = 'flex';
    };

    // ---- 战斗场面：每方编队全部单位，SD 小人底部对齐 ----
    // 图源优先级：用户配置（unit.avatar，编辑页/战斗页挑图或上传）> 官方 chibi 索引 > 占位框
    // data-unit-idx 供 sd_picker 事件委托用（点击小人换图）
    // ★ 统一站位框（2026-12-06）：框固定 108×148，图按「人物主体包围盒」等比缩放、脚底对齐。
    //   art/chibi 里宽图是「人物 + 超长武器特效」（如 10310 原图 1046×445，人物只占 215×420），
    //   旧写法 height:148 + max-width:66 会把宽图压到 66 宽后垂直居中 ⇒ 人物只剩一小点且悬空。
    //   现在由 tools/official/build-chibi-box.mjs 生成 OFFICIAL_CHIBI_BOX，
    //   只把 [原图宽,原图高,包围盒x,y,宽,高] 写成 CSS 变量，缩放/定位由 CSS 算（响应式自适应框高）。
    //   自定义头像 unit.avatar 没有包围盒 → 退回 contain + 底部对齐，不猜。
    function stageSpriteHtml(unit) {
        var name = (unit && unit.name) ? (unit.displayName || unit.name) : '';
        // ★ 自定义小人（unit.chibi）优先于官方映射；unit.avatar 仍为最高优先级（用户手动挑图/上传）
        var src = window.battleOutfit?.(unit) || (unit && unit.avatar) || (unit && unit.chibi) || (window.officialSdOf ? window.officialSdOf(unit) : '');
        var idx = (window.unitDatabase && unit) ? window.unitDatabase.findIndex(function (d) { return d.name === unit.name; }) : -1;
        var idxAttr = idx >= 0 ? ' data-unit-idx="' + idx + '"' : '';
        var attr = ' class="stage-sd" title="' + name + '（点击修改默认头像）"' + idxAttr;
        if (!src) {
            const portrait = figurePortrait(unit);
            if (portrait) return '<div' + attr + '><img class="stage-portrait" src="' + portrait + '" alt="' + name + '"></div>';
        }
        if (!src) return '<div' + attr + '><span class="stage-sd-absent">'
             + (name ? name.slice(0, 2) : '?') + '</span></div>';
        var box = (!window.battleOutfit?.(unit) && !unit.avatar && !unit.chibi && window.OFFICIAL_CHIBI_BOX)
            ? window.OFFICIAL_CHIBI_BOX[figureId(unit)] : null;
        var style = '';
        if (box && box.length === 6) {
            style = ' style="--iw:' + box[0] + ';--ih:' + box[1] + ';--bx:' + box[2]
                  + ';--by:' + box[3] + ';--bw:' + box[4] + ';--bh:' + box[5] + '"';
        }
        return '<div' + attr + style + '><img src="' + src + '" class="stage-sd-img'
             + (box ? '' : ' stage-sd-fit') + '" alt="' + name + '"></div>';
    }

    const escapeText = value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
    const unitName=u=>u?(u.displayName||u.name||'未命名'):'无';
    const getPlans=(unit,side)=>window.getBattleActionPlans?.(unit,window[side==='ally'?'enemyTeam':'allyTeam']||[])||[];
    function skillGlyph(s) {
        if (!s) return '—';
        return ({guard:'守',evade:'闪',counter:'反',ego:'E'})[s.type] || ({slash:'斩',pierce:'刺',blunt:'打'})[s.dmgType] || '攻';
    }
    function stageFigureHtml(unit,side) {
        const plans=getPlans(unit,side);
        const badges=plans.map(p=>{
            const color=SIN_COLORS[p.skill?.affinity]||'#a79a7d';
            const name=unitName(p.skill), target=unitName(p.target);
            const state=({cancelled:'取消',skipped:'未执行',done:'已结算',idle:'不行动',declared:'已声明',preview:'预计'})[p.state];
            const label=unitName(unit)+' · 槽'+(p.slot+1)+' · '+state+'：'+name+' → '+target+(Number.isInteger(p.targetSlot)?' · 目标槽'+(p.targetSlot+1):'')+(p.autoSkill?' · 自动技能':'')+(p.autoTarget?' · 自动目标':'');
            const image=p.skill&&window.officialSkillIconOf?.(p.skill.officialSkillId);
            return '<button type="button" class="stage-skill-hex'+(!p.skill?' empty':'')+'" data-slot="'+p.slot+'" data-state="'+p.state+'" title="'+escapeText(label)+'" aria-label="'+escapeText(label)+'" style="--slot-color:'+color+'"'+(window.isBattleRoundRunning?.()?' aria-disabled="true"':'')+'><span class="stage-skill-face"><span class="stage-skill-symbol">'+skillGlyph(p.skill)+'</span>'+(image?'<img class="stage-skill-image" src="'+escapeText(image)+'" alt="">':'')+'</span><span class="stage-skill-number">'+(p.slot+1)+'</span></button>';
        }).join('');
        return '<div class="stage-figure">'+stageSpriteHtml(unit)+'<div class="stage-skill-rack" aria-label="行动槽">'+badges+'</div></div>';
    }
    function renderStageSide(side) {
        var box = document.getElementById(side === 'ally' ? 'stage-ally' : 'stage-enemy');
        if (!box) return;
        var team = (side === 'ally' ? window.allyTeam : window.enemyTeam) || [];
        const rows = [];
        for (let i = 0; i < team.length; i += 4) {
            rows.push('<div class="stage-row">' + team.slice(i, i + 4).map(u=>stageFigureHtml(u,side)).join('') + '</div>');
        }
        box.innerHTML = rows.join('');
    }

    window.renderBattleStage = function () {
        renderStageSide('ally');
        renderStageSide('enemy');
        const stage = document.getElementById('battle-stage');
        if (stage) {
            const count = Math.max(window.allyTeam?.length || 0, window.enemyTeam?.length || 0);
            stage.style.setProperty('--rank-count', String(Math.max(1, Math.ceil(count / 4))));
        }
        drawTargets();
    };

    // ---- 拼点面板硬币图标化：覆盖 battle_system.js 的 _clashPanelCoins（● 字符 → 官方硬币素材） ----
    // 还在的硬币 = 官方正面（OFF_BattleUI_Coin_F）；已失去（coin-lost）= 官方碎裂图（coin_break）。
    // 素材链：art/official_battle → assets/official/core/battle/；正反面 OFF_BattleUI_Coin_F/B 补了改名副本。
    var CLASH_COIN_IMG = {
        alive: 'assets/official/core/battle/ui_coin_front.png',
        lost:  'assets/official/core/battle/coin_break.png'
    };
    window._clashPanelCoins = function () {
        var w = window._clashCoins; if (!w) return;
        function draw(cur, total) {
            var html = '';
            for (var i = 0; i < total; i++) {
                var lost = i >= cur;
                html += '<img class="clash-coin' + (lost ? ' coin-lost' : '') + '" src="'
                      + (lost ? CLASH_COIN_IMG.lost : CLASH_COIN_IMG.alive) + '" alt="">';
            }
            return html;
        }
        var a = document.getElementById('clash-atk-coins'), d = document.getElementById('clash-def-coins');
        if (a) a.innerHTML = draw(w.c1, w.n1);
        if (d) d.innerHTML = draw(w.c2, w.n2);
    };

    // ---- 编队变化 → 刷新场面（observer 覆盖 renderTeamPanels 的所有调用路径） ----
    function watchTeamUnits(containerId) {
        var el = document.getElementById(containerId);
        if (!el || typeof MutationObserver === 'undefined') return;
        new MutationObserver(function () { window.renderBattleStage(); })
            .observe(el, { childList: true });
    }

    let drag = null, selectedSource = null;
    function figures(side) {
        return document.getElementById('stage-' + side)?.querySelectorAll('.stage-figure')||[];
    }
    const badgeOf=(figure,slot)=>figure?.querySelector('.stage-skill-hex[data-slot="'+slot+'"]');
    const sideOf=u=>(window.allyTeam||[]).includes(u)?'ally':(window.enemyTeam||[]).includes(u)?'enemy':null;
    const usable=p=>p?.skill && !['cancelled','skipped','idle'].includes(p.state);
    function compatible(a,b) {
        const attack=s=>['attack','ego'].includes(s?.type);
        const def=s=>s&&(['attack','ego'].includes(s.type)||['enhanced','awakening','corrosion'].includes(s.subtype));
        return (attack(a)&&def(b))||(attack(b)&&def(a));
    }
    // The preview is intentionally not a new battle rule; actual pairing is supplied by the engine.
    function linkOf(unit,plan,plans) {
        const target=plan.clash?.unit||plan.target;
        if (!target) return null;
        const opponents=plans.get(target)||[];
        const candidates=opponents.filter(p=>usable(p)&&(!Number.isInteger(plan.targetSlot)||p.slot===plan.targetSlot));
        const reciprocal=candidates.find(p=>p.target===unit&&(!Number.isInteger(p.targetSlot)||p.targetSlot===plan.slot));
        const slot=plan.clash?.slot??(Number.isInteger(plan.targetSlot)?plan.targetSlot:(reciprocal||candidates[0])?.slot);
        const clash=!!plan.clash||!!(target!==unit&&sideOf(target)!==sideOf(unit)&&reciprocal&&compatible(plan.skill,reciprocal.skill)&&window.getBattleRules?.().clash&&!plan.locked);
        return {target,slot,clash};
    }
    function drawTargets() {
        const canvas=document.getElementById('target-lines');
        if (!canvas || !canvas.clientWidth) return;
        const rect=canvas.getBoundingClientRect(), ratio=window.devicePixelRatio||1;
        canvas.width=Math.round(rect.width*ratio);canvas.height=Math.round(rect.height*ratio);
        const ctx=canvas.getContext('2d');ctx.scale(ratio,ratio);
        const plans=new Map(),elements=new Map();
        for(const side of ['ally','enemy']){
            const fs=figures(side);
            (window[side+'Team']||[]).forEach((u,i)=>{
                plans.set(u,getPlans(u,side));elements.set(u,fs[i]);
                fs[i]?.querySelectorAll('.stage-skill-hex').forEach(b=>{
                    b.classList.remove('clash-mark');
                    b.classList.toggle('slot-selected',selectedSource?.unit===u&&Number(b.dataset.slot)===selectedSource.slot);
                });
            });
        }
        const center=el=>{const r=el.getBoundingClientRect();return [r.left+r.width/2-rect.left,r.top+r.height/2-rect.top];};
        function arrow(from,to,side,clash,auto,slot,moving){
            const [x,y]=center(from),[u,v]=to;
            if(Math.hypot(u-x,v-y)<2)return;
            const bend=(side==='ally'?-1:1)*(18+slot*3),mx=(x+u)/2,my=(y+v)/2+bend;
            ctx.strokeStyle=ctx.fillStyle=clash?'#f4d38a':side==='ally'?'#80cfeb':'#ff937e';
            ctx.lineWidth=clash?2.5:1.7;ctx.globalAlpha=moving||clash?1:.83;
            ctx.setLineDash(auto&&!moving&&!clash?[4,3]:[]);
            const angle=Math.atan2(v-my,u-mx), endX=u-7*Math.cos(angle), endY=v-7*Math.sin(angle);
            ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(mx,my,endX,endY);ctx.stroke();ctx.setLineDash([]);
            ctx.beginPath();ctx.moveTo(endX,endY);
            for(const offset of [-.5,.5])ctx.lineTo(endX-8*Math.cos(angle+offset),endY-8*Math.sin(angle+offset));
            ctx.closePath();ctx.fill();ctx.globalAlpha=1;
        }
        for(const [unit,list] of plans){
            const figure=elements.get(unit),side=sideOf(unit);
            for(const p of list){
                if(!usable(p))continue;
                const from=badgeOf(figure,p.slot);if(!from)continue;
                const moving=drag?.active&&drag.unit===unit&&drag.slot===p.slot;
                if(moving){arrow(from,[drag.x-rect.left,drag.y-rect.top],side,false,false,p.slot,true);continue;}
                const link=linkOf(unit,p,plans);
                if(!link||!elements.get(link.target))continue;
                const targetFigure=elements.get(link.target);
                const toBadge=Number.isInteger(link.slot)?badgeOf(targetFigure,link.slot):null;
                const to=toBadge||targetFigure.querySelector('.stage-sd');if(!to)continue;
                if(link.clash){from.classList.add('clash-mark');toBadge?.classList.add('clash-mark');}
                arrow(from,center(to),side,link.clash,p.autoTarget,p.slot,false);
            }
        }
    }
    function initTargeting() {
        const stage=document.getElementById('battle-stage');
        if(!stage)return;
        let suppressClick=false;
        function locate(el){
            const figure=el?.closest('.stage-figure');if(!figure)return null;
            const side=figure.closest('.stage-side').id==='stage-ally'?'ally':'enemy';
            const index=Array.from(figures(side)).indexOf(figure),unit=window[side+'Team']?.[index];
            const badge=el.closest('.stage-skill-hex');
            return unit?{side,index,unit,slot:badge?Number(badge.dataset.slot):null,badge}:null;
        }
        function readout(text){const el=document.getElementById('stage-action-readout');if(el)el.textContent=text;}
        function bind(source,dest){
            if(!dest||dest.side===source.side)return false;
            const idx=window[source.side+'Team'].indexOf(source.unit);
            return idx>=0 && window.setStageSlotTarget?.(source.side,idx,source.slot??0,dest.index,dest.slot);
        }
        stage.addEventListener('pointerdown',e=>{
            const source=locate(e.target);
            if(!source||e.button!==0||!e.isPrimary||window.isBattleRoundRunning?.())return;
            if(!usable(getPlans(source.unit,source.side)[source.slot??0]))return;
            suppressClick=false;
            drag={...source,slot:source.slot??0,id:e.pointerId,x:e.clientX,y:e.clientY,active:false};
        });
        stage.addEventListener('pointermove',e=>{
            if(!drag||e.pointerId!==drag.id)return;
            if(!drag.active&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)return;
            drag.active=true;drag.x=e.clientX;drag.y=e.clientY;
            if(!stage.hasPointerCapture(e.pointerId))stage.setPointerCapture(e.pointerId);
            drawTargets();
        });
        function finish(e){
            if(!drag||e.pointerId!==drag.id)return;
            const source=drag;drag=null;
            if(source.active&&e.type==='pointerup'){
                suppressClick=true;selectedSource=null;
                const hit=document.elementFromPoint(e.clientX,e.clientY);
                if(bind(source,locate(hit)))readout('已指定目标 · 第 '+(source.slot+1)+' 槽');
            }
            drawTargets();
        }
        stage.addEventListener('pointerup',finish);stage.addEventListener('pointercancel',finish);
        stage.addEventListener('pointerleave',e=>{if(drag&&!drag.active)finish(e);});
        stage.addEventListener('dragstart',e=>e.preventDefault());
        stage.addEventListener('click',e=>{
            if(suppressClick){e.stopImmediatePropagation();suppressClick=false;return;}
            const hit=locate(e.target);
            if(!hit?.badge)return;
            e.stopPropagation();
            readout(hit.badge.getAttribute('aria-label'));
            if(window.isBattleRoundRunning?.())return;
            if(selectedSource&&!window[selectedSource.side+'Team'].includes(selectedSource.unit))selectedSource=null;
            if(selectedSource&&bind(selectedSource,hit)){selectedSource=null;readout('已指定目标 · '+unitName(hit.unit)+' / 第 '+(hit.slot+1)+' 槽');}
            else if(usable(getPlans(hit.unit,hit.side)[hit.slot])){
                selectedSource=selectedSource?.unit===hit.unit&&selectedSource.slot===hit.slot?null:hit;
                if(selectedSource)readout(hit.badge.getAttribute('aria-label')+' · 点击敌方技能槽指定目标');
            }
            drawTargets();
        },true);
        document.addEventListener('change',drawTargets);
        if(typeof ResizeObserver!=='undefined')new ResizeObserver(drawTargets).observe(stage);
    }
    function initScene() {
        const stage = document.getElementById('battle-stage');
        const picker = document.getElementById('stage-scene');
        if (!stage || !picker) return;
        const key = 'limbus.scene.v1';
        try { picker.value = localStorage.getItem(key) || 'alley'; } catch (_) { /* optional */ }
        if (!picker.value) picker.value = 'alley';
        let version = 0;
        function update() {
            const current = ++version;
            const scene = picker.value;
            stage.style.removeProperty('--scene');
            if (!['alley','shelter','broadcast','office'].includes(scene)) return;
            const img = new Image();
            img.onload = () => {
                if (version === current) stage.style.setProperty('--scene', 'url("' + img.src + '")');
            };
            img.onerror = () => {
                if (version === current) picker.value = 'plain';
            };
            img.src = 'assets/official/core/battle/bg_' + scene + '.webp';
        }
        picker.addEventListener('change', () => {
            try { localStorage.setItem(key, picker.value); } catch (_) { /* optional */ }
            update();
        });
        stage.addEventListener('error', e => {
            const img = e.target;
            if (img.tagName !== 'IMG') return;
            if (img.classList.contains('stage-skill-image')) { img.remove(); return; }
            const label = document.createElement('span');
            label.className = 'stage-sd-absent';
            label.textContent = (img.alt || '?').slice(0, 2);
            img.replaceWith(label);
        }, true);
        update();
    }
    function init() {
        initScene();
        initTargeting();
        watchTeamUnits('ally-team-units');
        watchTeamUnits('enemy-team-units');
        window.renderBattleStage();
        window.updateSinResourceDisplay();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
