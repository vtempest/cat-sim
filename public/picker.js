const cats = document.querySelectorAll('#cats [data-cat]')
for (const button of cats) {
  button.addEventListener('click', () => {
    if (button.getAttribute('aria-pressed') === 'true') return
    for (const cat of cats) cat.setAttribute('aria-pressed', cat === button)
    window.dispatchEvent(new CustomEvent('choosecat', { detail: button.dataset.cat }))
  })
}
