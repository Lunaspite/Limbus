// All text in the guide is local. Moving the helper never changes a battle.
(function(){
    'use strict';
    const page=location.pathname.split('/').pop();
    const guides={
        'editor.html':[
            ['选择单位','在左侧选择一个单位。想从零开始，就点「新建单位」。'],
            ['制作技能','在攻击或防御技能旁点 ＋，再选「配置」。依次选择触发时机、目标和效果，最后填数值。'],
            ['试试组合','先在状态页创建一个状态，再让技能命中时施加它。回战场重新编队，就能观察效果。']
        ],
        'status_editor.html':[
            ['先选模板','新建状态后，选择持续效果、资源、标记或临时修正，系统会填好常用设置。'],
            ['强度与层数','强度决定每次效果有多强，层数可用来控制持续时间。调整衰减时机，就能改变消耗方式。'],
            ['让状态生效','在触发效果中选择发生时机和动作，然后去单位页把这个状态加到技能上。']
        ],
        'data_manager.html':[
            ['保存作品','下载备份，把单位、技能、被动和自定义状态一起带走。'],
            ['导入备份','合并会更新同一单位。覆盖会替换当前资料，建议先下载一份备份。']
        ],
        'battle':[
            ['开始第一回合','双方已有默认编队。直接点下方的「开始拼点」或「执行回合」，再看日志里发生了什么。'],
            ['换一套时装','在编队卡片的「时装」里挑选外观。关闭战斗规则里的时装选项，就能暂时恢复默认形象。'],
            ['一个人用多个技能','展开战斗规则，把「多行动槽」设为是。在单位卡片选行动槽数量，逐槽选技能和目标。'],
            ['改成普通回合制','把命中方式改成「基础威力单次命中」，再选出手顺序。冲突的规则会自动关闭。'],
            ['自己设计战斗','先在状态页制作效果，再在单位页配置技能。回到这里选择双方单位，观察战斗日志。']
        ]
    };
    const tips=guides[page]||guides.battle;
    let step=0;
    const host=document.createElement('aside');
    host.className='player-guide';
    host.setAttribute('aria-label','浮士德操作提示');
    host.innerHTML='<button type="button" class="guide-toggle" aria-label="浮士德操作提示，可拖动" aria-expanded="false"><img src="art/sd_chibi/400026_Faust_KidAppearance.png" alt="" draggable="false"><span>?</span></button>'+
        '<section hidden class="guide-bubble" aria-live="polite"><button type="button" class="guide-close" aria-label="收起提示">×</button><strong></strong><p></p><div><button type="button" class="guide-prev">上一条</button><small></small><button type="button" class="guide-next">下一条</button></div></section>';
    document.body.appendChild(host);
    const toggle=host.querySelector('.guide-toggle'), bubble=host.querySelector('section');
    function show(i){
        step=(i+tips.length)%tips.length;
        bubble.querySelector('strong').textContent=tips[step][0];
        bubble.querySelector('p').textContent=tips[step][1];
        bubble.querySelector('small').textContent=(step+1)+' / '+tips.length;
        bubble.hidden=false; toggle.setAttribute('aria-expanded','true');
        const b=host.getBoundingClientRect();
        bubble.style.left=Math.max(8,Math.min(window.innerWidth-bubble.offsetWidth-8,b.left))+'px';
        bubble.style.top=Math.max(8,Math.min(window.innerHeight-bubble.offsetHeight-8,b.top>bubble.offsetHeight+16?b.top-bubble.offsetHeight-8:b.bottom+8))+'px';
    }
    function close(){bubble.hidden=true;toggle.setAttribute('aria-expanded','false');}
    let start=null, moved=false;
    toggle.onclick=e=>{if(moved&&e.detail){moved=false;return;} if(bubble.hidden)show(step);else close();};
    host.querySelector('.guide-close').onclick=close;
    host.querySelector('.guide-next').onclick=()=>show(step+1);
    host.querySelector('.guide-prev').onclick=()=>show(step-1);
    document.addEventListener('keydown',e=>{if(e.key==='Escape')close();});
    function place(x,y){
        host.style.bottom='auto';
        host.style.left=Math.max(0,Math.min(window.innerWidth-host.offsetWidth,x))+'px';
        host.style.top=Math.max(0,Math.min(window.innerHeight-host.offsetHeight,y))+'px';
    }
    toggle.onpointerdown=e=>{
        const b=host.getBoundingClientRect();moved=false;
        start={x:e.clientX,y:e.clientY,left:b.left,top:b.top};
        toggle.setPointerCapture(e.pointerId);
    };
    toggle.onpointermove=e=>{
        if(!start)return;
        const x=e.clientX-start.x,y=e.clientY-start.y;
        if(Math.abs(x)+Math.abs(y)<5&&!moved)return;
        moved=true;close();place(start.left+x,start.top+y);
    };
    toggle.onpointercancel=toggle.onpointerup=()=>{start=null;};
    window.addEventListener('resize',()=>{close();if(host.style.top)place(host.offsetLeft,host.offsetTop);});
})();
