function makeVisible(element) {
  element.classList.add('is-visible');
}

export const reveal = {
  mounted(element, binding) {
    if (typeof IntersectionObserver === 'undefined') {
      makeVisible(element);
      return;
    }

    element.classList.add('reveal');

    const delay = binding.value?.delay;
    if (delay) {
      element.style.transitionDelay = `${delay}ms`;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            makeVisible(element);
            observer.unobserve(element);
          }
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -40px 0px' },
    );

    observer.observe(element);
    element._revealObserver = observer;
  },

  unmounted(element) {
    element._revealObserver?.disconnect();
    delete element._revealObserver;
  },
};