/* Hides links to Figma files unless "Show the Open in Figma button" is on in the admin (data.json → identity.figmaOpenBtn). */
(function(){
  var st=document.createElement('style');
  st.textContent='a[href*="figma.com/"]{display:none!important}';
  (document.head||document.documentElement).appendChild(st);
  fetch('/data.json',{cache:'no-store'}).then(function(r){return r.json();}).then(function(d){
    if(d&&d.identity&&d.identity.figmaOpenBtn&&st.parentNode)st.parentNode.removeChild(st);
  }).catch(function(){});
})();
