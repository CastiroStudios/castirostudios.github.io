    (() => {
      const $ = (selector, parent = document) => parent.querySelector(selector);

      /* --------------------------------------------------------
         COOKIE CONSENT
         We store a single, non-identifying value in localStorage
         ("all" or "essential"). Google Fonts is only requested
         from Google's servers after the visitor chooses "Accept
         all" — before that, the fallback font stack in :root is
         used, so no third-party request happens without consent.
         -------------------------------------------------------- */
      (() => {
        const STORAGE_KEY = 'castiro-cookie-consent';
        const banner      = $('#cookie-consent');
        const acceptBtn   = $('#cookie-accept');
        const declineBtn  = $('#cookie-decline');
        const reopenLink  = $('#cookie-preferences-link');

        function loadGoogleFonts() {
          if ($('#google-fonts-stylesheet')) return;

          const preconnect1 = document.createElement('link');
          preconnect1.rel = 'preconnect';
          preconnect1.href = 'https://fonts.googleapis.com';

          const preconnect2 = document.createElement('link');
          preconnect2.rel = 'preconnect';
          preconnect2.href = 'https://fonts.gstatic.com';
          preconnect2.crossOrigin = 'anonymous';

          const stylesheet = document.createElement('link');
          stylesheet.id = 'google-fonts-stylesheet';
          stylesheet.rel = 'stylesheet';
          stylesheet.href = 'https://fonts.googleapis.com/css2?family=Anton&family=DM+Mono:wght@400;500&family=Instrument+Serif:ital@1&family=Manrope:wght@400;500;600;700;800&display=swap';

          document.head.append(preconnect1, preconnect2, stylesheet);
        }

        let bannerTimer;
        function showBanner() {
          clearTimeout(bannerTimer);
          banner.hidden = false;
          requestAnimationFrame(() => banner.classList.add('visible'));
        }

        function hideBanner() {
          banner.classList.remove('visible');
          bannerTimer = setTimeout(() => { banner.hidden = true; }, 500);
        }

        function readStoredChoice() {
          try { return localStorage.getItem(STORAGE_KEY); }
          catch { return null; }
        }

        function storeChoice(choice) {
          try { localStorage.setItem(STORAGE_KEY, choice); }
          catch { /* private browsing / storage blocked — banner will just reappear next visit */ }
        }

        const savedChoice = readStoredChoice();
        if (savedChoice === 'all') {
          loadGoogleFonts();
        } else if (!savedChoice) {
          showBanner();
        }

        acceptBtn.addEventListener('click', () => {
          storeChoice('all');
          loadGoogleFonts();
          hideBanner();
        });

        declineBtn.addEventListener('click', () => {
          storeChoice('essential');
          hideBanner();
        });

        if (reopenLink) {
          reopenLink.addEventListener('click', () => showBanner());
        }
      })();
    })();
