/* "View the Figma file" buttons in case studies: open the portfolio's own Figma view
   (inside the portfolio, the parent page switches to it smoothly; on its own, the page goes to the portfolio). */
(function(){
  document.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('a[data-figma-view]');if(!a)return;
    var cs=(a.getAttribute('href').match(/cs=([\w-]+)/)||[])[1];
    if(window.parent!==window){
      e.preventDefault();
      try{window.parent.postMessage({type:'ak-open-figma',cs:cs},location.origin);}catch(err){window.top.location.href=a.href;}
    }
  });
})();
