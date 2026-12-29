const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { startFixture } = require('./fixtures/offline-normal-http.cjs')

async function check() {
  const assets = new Set(['sala/index.html','sala/guacamayo.jpg', ...['three.core.min', 'three.module.min', 'OrbitControls', 'RoomEnvironment'].map(file => 'ar/lib/' + file + '.js')])
  const fixture = await startFixture({ assets })
  const browser = await chromium.launch({ channel:'chrome', args:['--enable-unsafe-swiftshader'] })
  try {
    const page = await browser.newPage()
    page.setDefaultTimeout(8000)
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    await page.route('**/sala/index.html*', async route => {
      const response = await route.fetch()
      const body = (await response.text()).replace('let frameNo=', `
        const colors = new Uint8Array([0,0,255,255, 255,255,0,255, 255,0,0,255, 0,255,0,255])
        const feed = new T.DataTexture(colors,2,2)
        feed.needsUpdate=true
        renderer.initTexture(feed)
        renderer.xr.getBinding=()=>({getCameraImage:()=>renderer.properties.get(feed).__webglTexture})
        room.visible=tv.visible=false
        $('overlay').hidden=false
        placed=canCapture=true
        mediaState()
        window.captureAt = roll => {
          const view = {camera:{width:240,height:360},projectionMatrix:cam.projectionMatrix.elements,
            transform:{matrix:new T.Matrix4().makeRotationZ(roll*Math.PI/2).elements}}
          const buffer=frameBuffer(view), out=buffer.output
          buffer.draw(view)
          const ctx=out.getContext('2d')
          const rgb=(x,y)=>Array.from(ctx.getImageData(x,y,1,1).data).slice(0,3)
          buffer.dispose()
          return [out.width,out.height,rgb(4,4),rgb(out.width-5,4)]
        }
        let frameNo=`)
      await route.fulfill({response,body})
    })
    await page.goto(fixture.origin+'/sala/index.html?tv=43#'+encodeURIComponent(JSON.stringify([[32,'$175'],[43,'$275']])))
    await page.waitForFunction(()=>window.captureAt !== undefined)
    const red=[255,0,0],green=[0,255,0],blue=[0,0,255],yellow=[255,255,0]
    for (const [roll,w,h,left,right] of [[0,240,360,red,green],[1,360,240,green,yellow],[-1,360,240,blue,red],[2,240,360,yellow,blue]]) {
      assert.deepEqual(await page.evaluate(a=>captureAt(a),roll),[w,h,left,right])
    }
    for (const [width,height] of [[390,844],[844,390],[640,320]]) {
      await page.setViewportSize({width,height})
      const panels = await page.evaluate(()=>['bar','panel'].map(id=>{
        const el=document.getElementById(id),rect=el.getBoundingClientRect()
        return [rect.left,rect.right,rect.top,rect.bottom,el.scrollWidth-el.clientWidth]
      }))
      for (const [x,r,y,b,overflow] of panels) assert(x>=0 && r<=width && y>=0 && b<=height && overflow<=1)
      if (width>height) assert(panels[0][1]<width*.4 && panels[1][0]>width*.6)
      else assert(panels[0][3]<panels[1][2])
      await page.click('#clean')
      await page.click('#restore')
    }
    assert.deepEqual(errors,[])
    console.log('OK · 4 giros, 3 tamaños de pantalla, ocultar y mostrar')
  } finally {
    await browser.close()
    await fixture.close()
  }
}
check().catch(e=>{console.error(e);process.exitCode=1})
