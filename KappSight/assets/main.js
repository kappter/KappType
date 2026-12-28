/* KappSight bootstrap and global bindings. */
(function () {
  'use strict';

  var KS = window.KS;

  function init() {
    KS.initDisplay();

    var folderInput = KS.$('#folderInput');
    if (folderInput) {
      folderInput.addEventListener('change', function () {
        var files = Array.prototype.slice.call(folderInput.files || []);
        folderInput.value = '';
        if (files.length) KS.importFolderFiles(files);
      });
    }

    var clearBtn = KS.$('#clearBtn');
    if (clearBtn) {
      clearBtn.addEventListener('click', function () { KS.openClearConfirm(); });
    }

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        KS.handleEscape();
      }
    });

    document.addEventListener('visibilitychange', function () {
      if (typeof KS.pauseIfHidden === 'function') KS.pauseIfHidden();
    });

    window.addEventListener('beforeunload', function () {
      if (typeof KS.abortSession === 'function') KS.abortSession();
      if (typeof KS.revokeDatasetUrls === 'function') KS.revokeDatasetUrls();
    });

    KS.setScreen('setup', { scroll: false });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
