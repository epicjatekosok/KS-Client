"""Exercise the desktop HUD transitions in Chromium using the shipped stylesheet."""
from pathlib import Path
from playwright.sync_api import sync_playwright

sheet = Path(__file__).resolve().parents[1] / 'electron-app/overlay/lobby_theme.css'
html = """<style>
  .cont-hp,.cont-endurance { width:200px; height:24px; padding:2px; }
  .hp-progress,.endurance-progress { height:20px; background:red; }
  .hp-progress { transition:width .3s ease; }
  .endurance-progress { transition:width .6s ease; }
</style><main class="desktop-game-interface">
  <div class="cont-hp"><div class="hp-progress" style="width:0%"></div></div>
  <div class="cont-endurance"><div class="endurance-progress" style="width:0%"></div></div>
</main>"""

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page()
    page.set_content(html)
    page.add_style_tag(path=sheet)
    for selector, steps, duration in [('.hp-progress', 18, 300), ('.endurance-progress', 36, 600)]:
        bar = page.locator(selector)
        widths = bar.evaluate("""(el, duration) => {
          el.getBoundingClientRect();
          el.style.width='100%';
          const transition=el.getAnimations().find(a=>a.transitionProperty==='width');
          if (transition.effect.getTiming().duration !== duration) throw Error('HUD duration changed');
          transition.pause();
          const widths=[];
          for (let t=0; t<=duration; t++) {
            transition.currentTime=t;
            widths.push(el.getBoundingClientRect().width);
          }
          transition.finish();
          return widths;
        }""", duration)
        assert sorted(widths) == widths and widths[0] == 0 and widths[-1] == 200
        assert len(set(widths)) == steps + 1, (selector, len(set(widths)))
        bar.evaluate("""el=>{
          el.style.width='30%';el.style.backgroundColor='green';
          for(const a of el.getAnimations())a.finish();
        }""")
        assert bar.evaluate("el=>el.offsetWidth") == 60
        assert bar.evaluate("el=>getComputedStyle(el).backgroundColor") == 'rgb(0, 128, 0)'
        bar.evaluate("el=>el.replaceWith(el.cloneNode())")
        assert bar.evaluate("el=>getComputedStyle(el).transitionTimingFunction") == f'steps({steps})'
    page.evaluate("document.documentElement.toggleAttribute('data-ks-ultra-low',true)")
    for selector in ('.hp-progress','.endurance-progress'):
        assert page.locator(selector).evaluate("""el=>{
          el.style.width='61%';
          return el.offsetWidth===122 && !el.getAnimations().length;
        }""")
    page.locator('main').evaluate("el=>el.className='mobile-game-interface'")
    assert page.locator('.endurance-progress').evaluate("el=>getComputedStyle(el).transitionTimingFunction") == 'ease'
    browser.close()
print('PASS native HUD width, exact steps and duration, colours, remount and desktop scope')
