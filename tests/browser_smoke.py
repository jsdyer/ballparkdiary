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
    page.wait_for_selector('#workspace',timeout=45000)
    loc = lambda id_:page.locator('#'+id_)
    read = lambda id_:loc(id_).inner_text()
    def fits():
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    fits()
    picks = loc('series-picks')
    assert picks.bounding_box()['y'] + picks.bounding_box()['height'] < 540
    assert not loc('series-answer').is_visible()
    # A link from another tool should leave the site navigation above the quiz visible.
    page.goto(url + '?entry#seriesgame=jays&view=play')
    picks.wait_for()
    assert page.evaluate('scrollY') == 0
    picks.locator('button').last.press('Enter')
    assert 'You picked 34' in read('series-result')
    assert '17 runs' in read('series-result') and '4–2' in read('series-result')
    assert page.url.endswith('#seriesgame=jays&view=answer')
    assert loc('series-cards').locator('a').count() == 13
    assert loc('series-sources').locator('a').count() == 13
    assert loc('series-cards').locator('.sg-row b').all_text_contents() == ['4','2','3','4']
    loc('series-runs').click()
    assert loc('series-cards').locator('.sg-row b').all_text_contents() == ['17','20','34','26']
    loc('series-progress').locator('button').nth(4).click()
    assert '3–2' in read('series-note')
    assert page.url.endswith('#seriesgame=jays&view=answer&after=5&metric=runs')
    page.reload()
    loc('series-cards').wait_for()
    assert 'You picked' not in read('series-result')
    assert loc('series-cards').locator('a').count() == 10
    loc('series-wins').click()
    assert loc('series-cards').locator('.sg-row b').all_text_contents() == ['3','2','3','2']
    loc('series-progress').locator('button').last.click()
    fits()
    loc('series-cards').locator('a').last.click()
    loc('seriesgame').wait_for(state='hidden')
    assert 'November 1, 2025' in read('game-date')
    loc('series-open').click()
    picks.locator('button').first.click()
    assert 'Correct!' in read('series-result')
    loc('series-again').click()
    assert page.url.endswith('#seriesgame=jays&view=play')
    assert page.evaluate('scrollY') == 0
    page.goto(url+'?start')
    page.locator('.sg-actions a').click()
    loc('seriesgame').wait_for(state='hidden')
    assert 'July 1, 1997' in read('game-date')
    assert read('attendance')=='50,436'
    assert loc('line').bounding_box()['y'] < 885, loc('line').bounding_box()
    loc('rematch-open').click()
    loc('rematch').wait_for()
    assert '13 innings' in read('rematch-answer')
    assert '7 hits' in read('rematch-a')
    loc('rematch-progress').fill('21')
    assert '0–0' in read('rematch-b') and 'inning=21' in page.url
    loc('rematch-final').click()
    assert '33 hits' in read('rematch-b') and '6 h 14 min' in read('rematch-b')
    page.reload()
    loc('rematch').wait_for()
    assert loc('rematch-progress').input_value()=='22'
    assert 'one minute' in read('rematch-clock')
    loc('rematch-across').click()
    page.wait_for_selector('#rematch-progress[max="19"]')
    assert '6 h 13 min' in read('rematch-b') and '19 innings' in read('rematch-b')
    fits()
    loc('rematch-nine').click()
    assert not loc('rematch-clock').is_visible()
    loc('rematch-jays').click()
    assert loc('rematch-progress').get_attribute('max')=='19'
    loc('rematch-next').click()
    page.locator('#rematch summary').click()
    loc('rematch-club').select_option('MON')
    assert len(loc('rematch-pair').locator('option').all())>700
    fits()
    page.locator('#rematch-b a').first.click()
    loc('rematch').wait_for(state='hidden')
    assert 'August 23, 1989' in read('game-date')
    page.goto(url+'?default')
    loc('workspace').wait_for()
    assert loc('music').get_attribute('href').endswith('#date=1997-07-01')
    assert loc('box').get_attribute('href').endswith('/1997/B07010TOR1997.htm')
    page.screenshot(path=screenshots/f'opening-{width}.png',full_page=True)
    loc('rivalry').click()
    assert '2 of 43 games' == read('count')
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
    assert '13,630 games' in read('count')
    if not loc('player').is_visible():
        loc('clues').locator('summary').first.click()
    loc('player').fill('Larry Walker')
    assert '687 games' in read('count')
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
    page.goto(url+'#game=BOS202406260')
    page.wait_for_function("document.querySelector('#attendance').textContent==='34,756'")
    assert 'June 26, 2024' in read('game-date')
    assert 'Retrosheet lists 34,756' in read('suspension')
    assert 'how many people attended on each date' in read('suspension')
    assert 'August 26 afternoon' in read('suspension')
    fits()
    loc('suspension').get_by_text('evening game').click()
    page.wait_for_function("document.querySelector('#attendance').textContent==='29,097'")
    assert 'August 26, 2024' in read('game-date')
    assert not loc('suspension').is_visible()
    page.goto(url+'#game=TOR202008150')
    page.wait_for_function("document.querySelector('#game-date').textContent.includes('August 15, 2020')")
    assert read('attendance')=='Unavailable'
    assert 'Completed on' in read('suspension') and 'Retrosheet lists' not in read('suspension')
    page.goto(url+'#game=OAK199604010')
    page.wait_for_function("document.querySelector('#game-date').textContent.includes('April 1, 1996')")
    assert read('attendance')=='7,294'
    loc('playoffs').click()
    assert '95 games' in read('count')
    assert 'World Series · Game 6' in loc('phase-label').text_content()
    assert page.locator('#series a').count()==6
    assert read('home-runs')=='8'
    page.screenshot(path=screenshots/f'playoffs-{width}.png',full_page=True)
    loc('series').locator('a').first.click()
    page.wait_for_function("document.querySelector('#phase-label').textContent.includes('Game 1')")
    assert 'October 16, 1993' in read('game-date')
    assert '95 games' in read('count')
    assert loc('phase').input_value()=='post'
    loc('from-game').click()
    loc('standings-body').locator('tr.focus-club').wait_for()
    def record():
        return page.locator('#standings-body tr.focus-club td').all_text_contents()[:2]
    assert record()==['95','67'], record()
    assert loc('stand-year').input_value()=='1993'
    page.locator('#pennants a').nth(2).click()
    page.wait_for_function("document.querySelector('#stand-year').value==='1994'")
    assert record()==['74','40']
    assert loc('stand-permalink').get_attribute('href')=='#standings=MON-1994-0811'
    fits()
    page.screenshot(path=screenshots/f'standings-{width}.png',full_page=True)
    loc('day-prev').click()
    assert loc('stand-date').input_value()=='1994-08-10'
    assert record()==['74','39']
    loc('finish').click()
    assert record()==['74','40']
    loc('stand-year').select_option('1981')
    loc('stand-half').select_option('2')
    assert record()==['30','23']
    fits()
    loc('stand-half').select_option('1')
    assert record()==['30','25']
    loc('stand-club').select_option('TOR')
    loc('stand-year').select_option('2026')
    assert record()==['79','83']
    assert loc('recent').locator('a').count()==10
    loc('season-link').click()
    assert '162 games' in read('count')
    assert loc('music').is_hidden()
    assert '2026' in read('game-date')
    page.goto(url+'#standings=TOR-2025-0928')
    page.reload()
    loc('standings-body').locator('tr.focus-club').wait_for()
    assert record()==['94','68']
    assert 'tiebreaker' in read('season-context')
    loc('recent').locator('a').last.click()
    loc('ticket').wait_for()
    assert 'September 28, 2025' in read('game-date')
    assert 'Rogers Centre' in read('park-name')
    fits()
    page.emulate_media(media='print')
    assert loc('ticket').is_visible() and page.locator('.credit').is_visible()
    assert not loc('results').is_visible()
    page.emulate_media(media='screen')
    page.route('**/standings.json',lambda route:route.fulfill(status=503,body=''))
    page.goto(url+'?retry#standings=MON-1994-0811')
    loc('retry').wait_for()
    assert 'game archive is still available' in read('stand-message')
    page.unroute('**/standings.json')
    loc('retry').click()
    loc('standings-body').locator('tr.focus-club').wait_for()
    assert record()==['74','40']
    loc('games-mode').click()
    assert 'July 1, 1997' in read('game-date')
    reviews = page.locator('.season-links a')
    assert reviews.count() == 4
    reviews.nth(0 if width < 500 else 2).click()
    page.locator('.score').wait_for()
    fits()
    page.screenshot(path=screenshots/f'review-{width}.png',full_page=True)
    if width < 500:
        page.locator('.sheet a[href$="MON-1981-1004-2"]').first.click()
        loc('standings-body').locator('tr.focus-club').wait_for()
        assert record() == ['30','23']
        assert loc('stand-half').input_value() == '2'
    else:
        page.locator('a.result[href$="ATL199210240"]').click()
        page.wait_for_function("document.querySelector('#game-date').textContent.includes('October 24, 1992')")
        assert 'World Series · Game 6' in loc('phase-label').text_content()
    fits()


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
                    page.route('**/assets/tool-finder.js',lambda route:route.fulfill(status=200,body='',content_type='text/javascript'))
                    exercise(page,url,screenshots,width)
                    page.close()
                assert not errors,errors
                browser.close()
        finally:
            server.shutdown()
    print('Passed desktop and phone scorebook, game links, search, print and diary checks.')


if __name__=='__main__':
    main()
