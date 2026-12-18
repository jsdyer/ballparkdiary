"""Exercise the built archive over HTTP at the public project path."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import shutil
import tempfile
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def exercise(page, url, screenshots, width):
    page.set_viewport_size({'width':width,'height':900})
    page.goto(url)
    page.wait_for_selector('#workspace',timeout=10000)
    loc = lambda id_:page.locator('#'+id_)
    read = lambda id_:loc(id_).inner_text()
    def fits():
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    fits()
    assert 'July 1, 1997' in read('game-date')
    assert read('attendance')=='50,436'
    assert loc('line').bounding_box()['y'] < 885
    assert loc('music').get_attribute('href').endswith('#date=1997-07-01')
    assert loc('box').get_attribute('href').endswith('/1997/B07010TOR1997.htm')
    page.screenshot(path=screenshots/f'opening-{width}.png',full_page=True)
    loc('rivalry').click()
    assert '2 of 13 games' == read('count')
    loc('next').click()
    assert 'July 2, 1997' in read('game-date')
    assert '13' in read('moment')
    assert read('attendance')=='34,176'
    assert loc('box').get_attribute('href').endswith('/1997/B07020TOR1997.htm')
    loc('starters').locator('summary').click()
    assert page.locator('#rosters li').count()==18
    fits()
    page.screenshot(path=screenshots/f'rivalry-{width}.png',full_page=True)
    loc('save').click()
    loc('copy').click()
    page.wait_for_function("document.querySelector('#notice').textContent.toLowerCase().includes('link')")
    assert loc('permalink').get_attribute('href')=='#game=TOR199707020'
    page.reload()
    loc('diary').click()
    assert read('count')=='1 of 1 game'
    assert 'July 2, 1997' in read('game-date')
    loc('save').click()
    assert loc('empty').is_visible()
    loc('clear').click()
    assert '3,097 games' in read('count')
    if not loc('player').is_visible():
        loc('clues').locator('summary').first.click()
    loc('player').fill('Larry Walker')
    assert '651 games' in read('count')
    loc('player').fill('<script>nonexistent</script>')
    assert loc('empty').is_visible()
    loc('clear').click()
    loc('park').select_option('LAS01')
    assert read('count')=='1 of 2 games'
    assert 'Cashman Field' in read('park-name')
    loc('extras').locator('summary').click()
    loc('runs').select_option('6')
    loc('second').select_option('9')
    if loc('view').is_visible():
        loc('view').click()
    assert read('count')=='1 of 1 game'
    fits()
    page.goto(url+'#game=PHI199006111')
    page.wait_for_function("document.querySelector('#game-date').textContent.includes('Game 1')")
    assert read('attendance')=='Unavailable'
    page.goto(url+'#game=OAK199604010')
    page.wait_for_function("document.querySelector('#game-date').textContent.includes('April 1, 1996')")
    assert read('attendance')=='7,294'
    page.emulate_media(media='print')
    assert loc('ticket').is_visible() and page.locator('.credit').is_visible()
    assert not loc('results').is_visible()
    page.emulate_media(media='screen')


def main():
    screenshots=ROOT/'browser-checks'
    screenshots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temp:
        shutil.copytree(ROOT/'dist',Path(temp)/'ballparkdiary')
        server=ThreadingHTTPServer(('127.0.0.1',0),partial(QuietHandler,directory=temp))
        threading.Thread(target=server.serve_forever,daemon=True).start()
        url=f'http://127.0.0.1:{server.server_port}/ballparkdiary/'
        try:
            with sync_playwright() as p:
                browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'))
                errors=[]
                for width in [1280,360]:
                    page=browser.new_page()
                    page.on('pageerror',lambda e:errors.append(str(e)))
                    page.route('**/assets/tool-metrics.js',lambda route:route.fulfill(status=200,body='',content_type='text/javascript'))
                    exercise(page,url,screenshots,width)
                    page.close()
                assert not errors,errors
                browser.close()
        finally:
            server.shutdown()
    print('Passed desktop and phone scorebook, game links, search, print and diary checks.')


if __name__=='__main__':
    main()
