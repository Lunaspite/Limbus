/* Accept the legacy arithmetic expression grammar, never statements or arbitrary calls.
   The original evaluator remains the numerical authority after this structural check. */
(function(root){
  'use strict';
  const funcs=new Set(['min','max','floor','ceil','abs','round','random']);
  const roots=new Set(['self','target','context','damage','coin_power','coin_index','clash_count','self_count','self_potency','speed_diff','true','false','null']);
  const reserved=new Set(['constructor','prototype','__proto__','caller','callee','arguments','eval','Function']);
  const precedence={'||':1,'??':1,'&&':2,'==':3,'!=':3,'===':3,'!==':3,'<':4,'>':4,'<=':4,'>=':4,'+':5,'-':5,'*':6,'/':6,'%':6,'**':7};
  function validate(formula){
    if(typeof formula!=='string')return;
    if(formula.length>4096)throw Error('表达式过长');
    const src=formula.trim();if(!src)return;
    const tokens=[];let offset=0;
    while(offset<src.length){
      const m=/^\s*(?:(\d+(?:\.\d*)?(?:[eE][+-]?\d+)?|\.\d+)|([A-Za-z_$][A-Za-z0-9_$]*)|('[A-Za-z0-9_ -]*'|"[A-Za-z0-9_ -]*")|(===|!==|==|!=|<=|>=|&&|\|\||\?\?|\*\*|[+\-*/%<>()!,.?:[\]]))/.exec(src.slice(offset));
      if(!m)throw Error('不安全或不支持的表达式符号：'+src.slice(offset,offset+20));
      offset+=m[0].length;tokens.push({value:m[1]||m[2]||m[3]||m[4],kind:m[1]?'number':m[2]?'id':m[3]?'string':'op'});
      if(tokens.length>512)throw Error('表达式过于复杂');
    }
    let pos=0,depth=0;
    const peek=()=>tokens[pos]?.value;
    const take=()=>{const t=tokens[pos++];if(!t)throw Error('表达式不完整');return t;};
    const need=v=>{if(take().value!==v)throw Error('表达式缺少 '+v);};
    const property=t=>{const name=t.kind==='string'?t.value.slice(1,-1):t.value;if(reserved.has(name)||!['id','string','number'].includes(t.kind))throw Error('禁止访问属性 '+name);};
    function atom(){
      if(++depth>64)throw Error('表达式嵌套过深');
      const t=take();
      if(['!','+','-'].includes(t.value))atom();
      else if(t.value==='('){expr(0);need(')');}
      else if(t.kind==='number'||t.kind==='string'){}
      else if(t.kind==='id'&&funcs.has(t.value)){need('(');if(peek()!==')'){expr(0);while(peek()===','){take();expr(0);}}need(')');}
      else if(t.kind==='id'&&roots.has(t.value)){
        while(peek()==='.'||peek()==='['){
          const op=take().value;
          if(op==='.') {const p=take();if(p.kind!=='id')throw Error('属性必须是标识符');property(p);}
          else {const p=take();if(p.kind!=='string'&&p.kind!=='number')throw Error('索引必须是常量');property(p);need(']');}
        }
      }else throw Error('禁止的表达式标识符 '+t.value);
      depth--;
    }
    function expr(min){
      atom();
      while(Object.hasOwn(precedence,peek())&&precedence[peek()]>=min){const op=take().value;expr(precedence[op]+(op==='**'?0:1));}
      if(min===0&&peek()==='?'){take();expr(0);need(':');expr(0);}
    }
    expr(0);if(pos!==tokens.length)throw Error('表达式中存在未允许的语法 '+peek());
    // Reject grammar combinations that the original JS expression parser would not accept.
    // No execution: only parse the already-whitelisted token stream.
    try { new Function('return ('+src+');'); } catch(e){throw Error('表达式语法无效：'+e.message);}
  }
  root.LegacyFormulaGuard=Object.freeze({validate});
})(globalThis);
