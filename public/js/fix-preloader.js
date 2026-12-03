// Hide preloader safely without mutating React DOM tree
(function() {
  function hidePreloader() {
    var preloader = document.getElementById('preloader');
    if (preloader) {
      preloader.classList.add('preloader-hidden');
      window.setTimeout(function() {
        preloader.remove();
      }, 500);
    }
  }
  
  if (document.readyState === 'complete') {
    window.setTimeout(hidePreloader, 100);
  } else {
    window.addEventListener('load', hidePreloader, { once: true });
  }
})();
