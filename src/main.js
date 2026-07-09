// Sticky mobile CTA: aparece solo después de pasar el hero.
const stickyCta = document.querySelector("#stickyCta");
const hero = document.querySelector(".hero");

if (stickyCta && hero) {
  const heroObserver = new IntersectionObserver(
    ([entry]) => {
      stickyCta.classList.toggle("is-visible", !entry.isIntersecting);
    },
    { rootMargin: "-10% 0px 0px 0px" },
  );
  heroObserver.observe(hero);
}

// Vídeos: patrón lite-embed. El iframe de Vimeo solo se crea cuando el
// usuario hace click, nunca en la carga inicial (mejor rendimiento y
// nunca autoplay sin permiso, ver design.md §"Imaginería").
const lightbox = document.querySelector("#videoLightbox");
const lightboxSlot = document.querySelector("#lightboxVideoSlot");
const lightboxClose = document.querySelector("#lightboxClose");
const lightboxFallback = document.querySelector("#lightboxFallback");
const lightboxFallbackProvider = document.querySelector("#lightboxFallbackProvider");

// Dos proveedores de vídeo en la página (Vimeo para testimonios/método,
// YouTube para la historia de Transi en la sección de bio): cada trigger
// lleva data-vimeo-id o data-youtube-id, y esto resuelve el embed correcto.
function embedFor(el) {
  if (el.dataset.vimeoId) {
    return {
      src: `https://player.vimeo.com/video/${el.dataset.vimeoId}?autoplay=1&title=0&byline=0&portrait=0`,
      allow: "autoplay; fullscreen; picture-in-picture",
      watchUrl: `https://vimeo.com/${el.dataset.vimeoId}`,
      providerName: "Vimeo",
    };
  }
  if (el.dataset.youtubeId) {
    return {
      src: `https://www.youtube-nocookie.com/embed/${el.dataset.youtubeId}?autoplay=1&rel=0`,
      allow: "autoplay; encrypted-media; picture-in-picture",
      watchUrl: `https://youtu.be/${el.dataset.youtubeId}`,
      providerName: "YouTube",
    };
  }
  return null;
}

function openVideo(el) {
  const embed = embedFor(el);
  if (!lightbox || !lightboxSlot || !embed) return;
  const iframe = document.createElement("iframe");
  iframe.className = "video-frame";
  iframe.src = embed.src;
  iframe.allow = embed.allow;
  iframe.allowFullscreen = true;
  iframe.title = "Vídeo";
  lightboxSlot.replaceChildren(iframe);
  lightbox.classList.add("is-open");
  lightboxClose?.focus();
  // Respaldo si el embed está restringido a otro dominio (ver design.md):
  // siempre hay una salida a la página original del vídeo.
  if (lightboxFallback) lightboxFallback.href = embed.watchUrl;
  if (lightboxFallbackProvider) lightboxFallbackProvider.textContent = embed.providerName;
}

function closeVideo() {
  if (!lightbox || !lightboxSlot) return;
  lightbox.classList.remove("is-open");
  lightboxSlot.replaceChildren();
}

// Si el usuario acaba de arrastrar el carrusel, el click que sigue al
// soltar no debe abrir el vídeo (ver setUpCarousel más abajo).
let suppressNextClick = false;

document.querySelectorAll("[data-vimeo-id], [data-youtube-id]").forEach((el) => {
  el.addEventListener("click", () => {
    if (suppressNextClick) {
      suppressNextClick = false;
      return;
    }
    openVideo(el);
  });
  el.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openVideo(el);
    }
  });
});

lightboxClose?.addEventListener("click", closeVideo);
lightbox?.addEventListener("click", (event) => {
  if (event.target === lightbox) closeVideo();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeVideo();
});

// Carrusel de testimonios en vídeo (estilo Apple): cards grandes con snap,
// flechas, dots y foco atenuado en las tarjetas fuera de centro.
document.querySelectorAll(".video-carousel").forEach((carousel) => {
  const strip = carousel.querySelector(".video-strip");
  const prevBtn = carousel.querySelector(".carousel-nav.prev");
  const nextBtn = carousel.querySelector(".carousel-nav.next");
  const dotsHost = carousel.parentElement.querySelector(".carousel-dots");
  const slides = strip ? [...strip.children] : [];
  if (!strip || slides.length === 0) return;

  slides.forEach((slide, i) => {
    if (i === 0) slide.classList.add("is-active");
  });

  let dots = [];
  if (dotsHost) {
    dots = slides.map((_, i) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.setAttribute("aria-label", `Ir al testimonio ${i + 1}`);
      if (i === 0) dot.classList.add("is-active");
      dot.addEventListener("click", () => {
        slides[i].scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
      });
      dotsHost.appendChild(dot);
      return dot;
    });
  }

  function setActive(index) {
    slides.forEach((slide, i) => slide.classList.toggle("is-active", i === index));
    dots.forEach((dot, i) => dot.classList.toggle("is-active", i === index));
  }

  function updateNavState() {
    const max = strip.scrollWidth - strip.clientWidth - 2;
    prevBtn?.classList.toggle("is-disabled", strip.scrollLeft <= 2);
    nextBtn?.classList.toggle("is-disabled", strip.scrollLeft >= max);
  }

  const centerObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) setActive(slides.indexOf(entry.target));
      });
    },
    { root: strip, threshold: 0.6 },
  );
  slides.forEach((slide) => centerObserver.observe(slide));

  strip.addEventListener("scroll", () => updateNavState(), { passive: true });
  updateNavState();
  carousel.classList.add("is-ready");

  function scrollByCard(direction) {
    const card = slides[0];
    const gap = parseFloat(getComputedStyle(strip).columnGap || "0");
    strip.scrollBy({ left: direction * (card.offsetWidth + gap), behavior: "smooth" });
  }

  prevBtn?.addEventListener("click", () => scrollByCard(-1));
  nextBtn?.addEventListener("click", () => scrollByCard(1));

  // Arrastrar con el ratón en desktop (el táctil ya funciona nativamente).
  let isPointerDown = false;
  let dragStartX = 0;
  let dragStartScroll = 0;
  let dragDistance = 0;

  strip.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "touch") return;
    isPointerDown = true;
    dragDistance = 0;
    dragStartX = event.clientX;
    dragStartScroll = strip.scrollLeft;
    strip.classList.add("is-dragging");
  });

  strip.addEventListener("pointermove", (event) => {
    if (!isPointerDown) return;
    const delta = event.clientX - dragStartX;
    dragDistance = Math.abs(delta);
    strip.scrollLeft = dragStartScroll - delta;
  });

  function endDrag() {
    if (!isPointerDown) return;
    isPointerDown = false;
    strip.classList.remove("is-dragging");
    if (dragDistance > 6) suppressNextClick = true;
  }

  strip.addEventListener("pointerup", endDrag);
  strip.addEventListener("pointerleave", endDrag);
});
