package com.avatun.mobile

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RadialGradient
import android.graphics.Shader
import android.os.SystemClock
import android.view.View
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.ViewManager
import com.facebook.react.uimanager.annotations.ReactProp
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.min
import kotlin.math.sin

internal class AvaEarthOrbPackage : ReactPackage {
    override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> = emptyList()
    override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> =
        listOf(AvaEarthManager())
}

private class AvaEarthManager : SimpleViewManager<AvaEarthView>() {
    override fun getName() = "AvaEarthOrb"
    override fun createViewInstance(context: ThemedReactContext) = AvaEarthView(context)
    @ReactProp(name = "atlasAccent")
    fun atlasAccent(view: AvaEarthView, value: String?) { view.setAtlasAccent(value) }
    @ReactProp(name = "neonAccent")
    fun neonAccent(view: AvaEarthView, value: String?) { view.setNeonAccent(value) }
    @ReactProp(name = "active")
    fun active(view: AvaEarthView, value: Boolean) { view.active = value; view.invalidate() }
    @ReactProp(name = "located")
    fun located(view: AvaEarthView, value: Boolean) { view.located = value; view.invalidate() }
    @ReactProp(name = "motionEnabled")
    fun motion(view: AvaEarthView, value: Boolean) { view.setMotion(value) }
}

private data class Flight(val start: Double, val period: Double, val height: Float, val tint: Int, val slant: Float)

/** Atlas uses the selected accent as a tint, not as the ocean's base color. */
private class AtlasEarthColors(val accent: Int) {
    private val paper = 0xfff6f7ee.toInt()
    private val sage = 0xffd9e3d8.toInt()
    private val graphite = 0xff263a32.toInt()
    private val rimInk = blend(graphite,accent,.65f)
    val aura = RadialGradient(120f,120f,120f,intArrayOf(alpha(accent,0),alpha(accent,38),alpha(accent,0)),
        floatArrayOf(0f,.77f,1f), Shader.TileMode.CLAMP)
    val brightGlass = RadialGradient(87f,66f,154f,
        intArrayOf(0xfffbfcf4.toInt(),blend(paper,accent,.12f),blend(sage,accent,.24f),blend(sage,accent,.39f)),
        floatArrayOf(0f,.36f,.81f,1f), Shader.TileMode.CLAMP)
    val quietGlass = RadialGradient(87f,66f,154f,
        intArrayOf(0xfffbfcf4.toInt(),blend(paper,accent,.07f),blend(sage,accent,.12f),blend(sage,accent,.20f)),
        floatArrayOf(0f,.37f,.83f,1f),Shader.TileMode.CLAMP)
    val rim = LinearGradient(60f,34f,185f,211f,intArrayOf(blend(paper,accent,.33f),rimInk,blend(paper,accent,.60f)),
        floatArrayOf(0f,.51f,1f),Shader.TileMode.CLAMP)
    val shade = RadialGradient(88f,79f,146f,
        intArrayOf(alpha(graphite,0),alpha(graphite,0),alpha(rimInk,47)),
        floatArrayOf(0f,.65f,1f),Shader.TileMode.CLAMP)
    private val activeButtonInk = blend(graphite,accent,.72f)
    private val quietButtonInk = blend(graphite,accent,.30f)
    val powerOn = LinearGradient(97f,90f,145f,149f,activeButtonInk,blend(graphite,accent,.20f),Shader.TileMode.CLAMP)
    val powerOff = LinearGradient(97f,90f,145f,149f,quietButtonInk,graphite,Shader.TileMode.CLAMP)
    val powerRim = blend(paper,accent,.44f)
    val glyph = 0xfffbfff8.toInt()
    val pin = rimInk
    val reflectOn = 0xcafffff7.toInt()
    val reflectOff = 0x9cfffdf3.toInt()
    val gridOn = alpha(rimInk,48)
    val gridOff = alpha(graphite,35)
    val landOn = intArrayOf(alpha(rimInk,114),alpha(rimInk,166),alpha(rimInk,213))
    val landOff = intArrayOf(alpha(graphite,106),alpha(graphite,151),alpha(graphite,195))
    val craftPanel = blend(paper,accent,.22f)
    val craftBody = blend(paper,accent,.34f)
    val craftInk = rimInk

    private fun alpha(color:Int, value:Int) = (color and 0x00ffffff) or (value shl 24)
    private fun blend(a:Int, b:Int, amount:Float):Int{
        fun pair(x:Int,y:Int) = (x+(y-x)*amount).toInt()
        return Color.rgb(pair(Color.red(a),Color.red(b)),pair(Color.green(a),Color.green(b)),pair(Color.blue(a),Color.blue(b)))
    }
}

/** Cached shaders for the selected Neon hue. Alpha and contrast stay independent of hue. */
private class NeonEarthColors(val accent: Int) {
    private val ink = 0xff080b14.toInt()
    private val white = 0xfff8fbff.toInt()
    private fun mix(a: Int, b: Int, k: Float): Int {
        fun channel(x: Int, y: Int) = (x + (y - x) * k).toInt()
        return Color.rgb(channel(Color.red(a),Color.red(b)),channel(Color.green(a),Color.green(b)),channel(Color.blue(a),Color.blue(b)))
    }
    private fun dark(k: Float) = mix(ink,accent,k)
    private fun light(k: Float) = mix(accent,white,k)
    private fun alpha(color: Int, value: Int) = (color and 0xffffff) or (value shl 24)
    val aura = RadialGradient(120f,120f,120f,intArrayOf(alpha(accent,0),alpha(accent,49),alpha(accent,0)),
        floatArrayOf(0f,.79f,1f), Shader.TileMode.CLAMP)
    val bright = RadialGradient(87f,66f,151f,intArrayOf(dark(.64f),dark(.34f),dark(.14f),dark(.08f)),
        floatArrayOf(0f,.35f,.755f,1f),Shader.TileMode.CLAMP)
    val quiet = RadialGradient(87f,66f,146f,intArrayOf(dark(.45f),dark(.25f),dark(.10f)),
        floatArrayOf(0f,.48f,1f),Shader.TileMode.CLAMP)
    val rim = LinearGradient(60f,34f,185f,211f,intArrayOf(light(.62f),dark(.45f),light(.24f)),
        floatArrayOf(0f,.56f,1f),Shader.TileMode.CLAMP)
    val shade = RadialGradient(88f,79f,146f,intArrayOf(alpha(ink,0),alpha(ink,19),alpha(dark(.09f),170)),
        floatArrayOf(0f,.59f,1f),Shader.TileMode.CLAMP)
    val powerOn = LinearGradient(97f,90f,145f,149f,dark(.63f),dark(.20f),Shader.TileMode.CLAMP)
    val powerOff = LinearGradient(97f,90f,145f,149f,dark(.43f),dark(.14f),Shader.TileMode.CLAMP)
    val powerRim = light(.35f)
    val gridOn = alpha(light(.16f),44)
    val gridOff = alpha(light(.16f),33)
    val reflectOn = alpha(light(.73f),158)
    val reflectOff = alpha(light(.62f),100)
    val landOn = intArrayOf(alpha(light(.22f),81),alpha(light(.32f),141),alpha(light(.49f),199))
    val landOff = intArrayOf(alpha(light(.15f),65),alpha(light(.24f),118),alpha(light(.38f),169))
    val craftPanel = dark(.27f)
    val craftBody = dark(.42f)
    val craftInk = light(.39f)
    val pin = light(.6f)
    val pinCenter = dark(.56f)
}

private class AvaEarthView(context: Context) : View(context) {
    var active = false
    var located = false
    private var atlas: AtlasEarthColors? = null
    private var neon: NeonEarthColors? = null
    fun setNeonAccent(value: String?) {
        val color = value?.takeIf { it.matches(Regex("#[0-9a-fA-F]{6}")) }?.let(Color::parseColor)
        if (color == neon?.accent) return
        neon = color?.let(::NeonEarthColors)
        invalidate()
    }
    fun setAtlasAccent(value: String?) {
        val color = value?.takeIf { it.matches(Regex("#[0-9a-fA-F]{6}")) }?.let(Color::parseColor)
        if (color == atlas?.accent) return
        atlas = color?.let(::AtlasEarthColors)
        invalidate()
    }
    private var motion = false
    private var start = 0L
    private val cx = 120f
    private val radius = 92f
    private val tilt = Math.toRadians(15.0)
    private val tiltCos = cos(tilt).toFloat()
    private val tiltSin = sin(tilt).toFloat()
    private val flights = arrayOf(
        Flight(-2.41, 12.8, -39f, Color.rgb(150,225,249), -0.035f),
        Flight(0.35, 15.6, 11f, Color.rgb(178,188,255), 0.045f),
        Flight(1.40, 18.2, 45f, Color.rgb(137,237,204), -0.060f),
    )
    private val samples = readSamples(context)
    private val dots = Array(3) { FloatArray(samples.size * 2 / 3) }
    private val counts = IntArray(3)
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        strokeCap = Paint.Cap.ROUND
        strokeJoin = Paint.Join.ROUND
    }
    private val limb = Path().apply { addCircle(cx, cx, radius, Path.Direction.CW) }
    private val pin = Path().apply {
        moveTo(120f, 90f); cubicTo(107f, 76f, 112f, 67f, 120f, 67f)
        cubicTo(128f, 67f, 133f, 76f, 120f, 90f); close()
    }
    private val brightGlass = RadialGradient(87f, 66f, 151f,
        intArrayOf(0xff478f9a.toInt(),0xff1a455e.toInt(),0xff0a1930.toInt(),0xff0a1427.toInt()),
        floatArrayOf(0f,.35f,.755f,1f), Shader.TileMode.CLAMP)
    private val quietGlass = RadialGradient(87f, 66f, 146f,
        intArrayOf(0xff304c68.toInt(),0xff172d4a.toInt(),0xff0a162b.toInt()),
        floatArrayOf(0f,.48f,1f), Shader.TileMode.CLAMP)
    private val aura = RadialGradient(cx,cx,120f,intArrayOf(0x00040b17,0x293d7fb8,0x004a7eae),
        floatArrayOf(0f,.79f,1f),Shader.TileMode.CLAMP)
    private val rim = LinearGradient(60f,34f,185f,211f,intArrayOf(0xffa4dfec.toInt(),0xff315175.toInt(),0xff779bd8.toInt()),
        floatArrayOf(0f,.56f,1f),Shader.TileMode.CLAMP)
    private val shade = RadialGradient(88f,79f,146f,intArrayOf(0x00071523,0x13071523,0xb0080f23.toInt()),
        floatArrayOf(0f,.59f,1f),Shader.TileMode.CLAMP)
    private val power = LinearGradient(97f,90f,145f,149f,0xff2e6577.toInt(),0xff0f233e.toInt(),Shader.TileMode.CLAMP)

    init { importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO; isClickable = false }

    fun setMotion(enabled: Boolean) {
        if (motion != enabled) {
            motion = enabled
            start = SystemClock.uptimeMillis()
            invalidate()
        }
    }

    override fun onWindowVisibilityChanged(visibility: Int) {
        super.onWindowVisibilityChanged(visibility)
        if (visibility == VISIBLE) invalidate()
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val scale = min(width,height)/240f
        if (scale <= 0f) return
        val t = if (motion) (SystemClock.uptimeMillis()-start)/1000.0 else 0.0
        canvas.save()
        canvas.translate((width-240f*scale)/2f,(height-240f*scale)/2f)
        canvas.scale(scale,scale)

        gradientCircle(canvas, 120f, atlas?.aura ?: neon?.aura ?: aura)
        drawFlightLayer(canvas,t,false)
        // The ocean is opaque. A far-side craft disappears at the limb, never above the glass.
        gradientCircle(canvas,radius,if(active) (atlas?.brightGlass ?: neon?.bright ?: brightGlass) else (atlas?.quietGlass ?: neon?.quiet ?: quietGlass))
        // Do not clip or soften rear crafts independently; the globe itself covers them.
        canvas.save()
        canvas.clipPath(limb)
        paint.style = Paint.Style.STROKE
        paint.strokeWidth = .55f
        paint.color = if(active) (atlas?.gridOn ?: neon?.gridOn ?: 0x265babc5) else (atlas?.gridOff ?: neon?.gridOff ?: 0x234f749b)
        for (dy in -58..58 step 29) {
            val extent = kotlin.math.sqrt(radius*radius-dy*dy)
            canvas.drawOval(cx-extent,cx+dy-9f,cx+extent,cx+dy+9f,paint)
        }
        drawEarth(canvas,t)
        gradientCircle(canvas,radius,atlas?.shade ?: neon?.shade ?: shade)
        canvas.restore()

        paint.style=Paint.Style.STROKE
        paint.strokeWidth=if(atlas!=null) 1.8f else 1.35f
        paint.shader=atlas?.rim ?: neon?.rim ?: rim
        canvas.drawCircle(cx,cx,radius,paint)
        paint.shader=null
        paint.color=if(active) (atlas?.reflectOn ?: neon?.reflectOn ?: 0x9acaeff6.toInt()) else (atlas?.reflectOff ?: neon?.reflectOff ?: 0x59beddf3)
        paint.strokeWidth=2.2f
        canvas.drawArc(34f,34f,206f,206f,200f,50f,false,paint)
        drawFlightLayer(canvas,t,true)
        drawPower(canvas)
        canvas.restore()
        if (motion && isShown && windowVisibility == VISIBLE) postInvalidateDelayed(32L)
    }

    private fun gradientCircle(c: Canvas, r: Float, shader: Shader) {
        paint.style=Paint.Style.FILL
        paint.color=Color.WHITE
        paint.shader=shader
        c.drawCircle(cx,cx,r,paint)
        paint.shader=null
    }

    private fun drawEarth(c: Canvas,t:Double) {
        val lon=Math.toRadians(17.0) + (t % 34.0)*2*PI/34.0
        val a=cos(lon).toFloat()
        val b=sin(lon).toFloat()
        counts.fill(0)
        var i=0
        while(i<samples.size){
            val x=samples[i]
            val y=samples[i+1]
            val z=samples[i+2]
            i+=3
            val h=z*a+x*b
            val depth=h*tiltCos+y*tiltSin
            if (depth<=.015f) continue
            val bucket=if(depth>.70f) 2 else if(depth>.34f) 1 else 0
            val index=counts[bucket]
            dots[bucket][index]=cx+radius*(x*a-z*b)
            dots[bucket][index+1]=cx+radius*(h*tiltSin-y*tiltCos)
            counts[bucket]+=2
        }
        for(k in 0..2) {
            if(counts[k]==0) continue
            paint.color=(if(active) (atlas?.landOn ?: neon?.landOn) else (atlas?.landOff ?: neon?.landOff))?.get(k) ?: when(k) { 0 -> 0x486ab1d9; 1 -> 0x846bb9d7.toInt(); else -> 0xb69ce5e8.toInt() }
            paint.strokeWidth=.75f+k*.25f
            c.drawPoints(dots[k],0,counts[k],paint)
        }
    }

    private fun drawFlightLayer(c:Canvas,t:Double,front:Boolean){
        for (flight in flights){
            val a=flight.start+(t%flight.period)*2*PI/flight.period
            val depth=sin(a).toFloat()
            if ((depth>=0f)!=front) continue
            val x=cos(a).toFloat()*106f
            val y=flight.height+depth*18f+x*flight.slant
            c.save()
            c.translate(cx+x,cx+y)
            c.rotate(flight.slant*180f)
            val perspective=(.88f+depth*.19f)*.84f
            c.scale(perspective,perspective)
            drawCraft(c,flight.tint,front)
            c.restore()
        }
    }

    private fun drawCraft(c:Canvas,tint:Int,near:Boolean){
        paint.style=Paint.Style.FILL
        paint.color=atlas?.craftPanel ?: neon?.craftPanel ?: 0xff203851.toInt()
        c.drawRoundRect(-13f,-3.3f,-4f,3.3f,1f,1f,paint)
        c.drawRoundRect(4f,-3.3f,13f,3.3f,1f,1f,paint)
        paint.color=atlas?.craftBody ?: neon?.craftBody ?: 0xff2b536e.toInt()
        c.drawRoundRect(-3.2f,-5.7f,3.2f,5.7f,1.3f,1.3f,paint)
        paint.style=Paint.Style.STROKE
        paint.color=atlas?.craftInk ?: neon?.craftInk ?: tint
        paint.alpha=if(near) 253 else 198
        paint.strokeWidth=.85f
        c.drawRoundRect(-13f,-3.3f,-4f,3.3f,1f,1f,paint)
        c.drawRoundRect(4f,-3.3f,13f,3.3f,1f,1f,paint)
        c.drawRoundRect(-3.2f,-5.7f,3.2f,5.7f,1.3f,1.3f,paint)
        c.drawLine(-8.5f,-3.3f,-8.5f,3.3f,paint)
        c.drawLine(8.5f,-3.3f,8.5f,3.3f,paint)
        c.drawLine(-12f,0f,-5f,0f,paint)
        c.drawLine(5f,0f,12f,0f,paint)
        c.drawLine(-4f,0f,-3.2f,0f,paint)
        c.drawLine(3.2f,0f,4f,0f,paint)
        c.drawLine(0f,5.7f,0f,7.8f,paint)
        c.drawArc(-4f,5f,4f,12f,41f,98f,false,paint)
    }

    private fun drawPower(c: Canvas) {
        c.save()
        c.scale(.86f,.86f,cx,cx)
        gradientCircle(c,30f,(if(active) (atlas?.powerOn ?: neon?.powerOn) else (atlas?.powerOff ?: neon?.powerOff)) ?: power)
        paint.style=Paint.Style.STROKE
        paint.color=atlas?.powerRim ?: neon?.powerRim ?: 0xff86afcc.toInt()
        paint.strokeWidth=1.15f
        c.drawCircle(cx,cx,30f,paint)
        paint.color=atlas?.glyph ?: 0xffe6fffa.toInt()
        paint.strokeWidth=3.1f
        c.drawLine(cx,105.5f,cx,118f,paint)
        c.drawArc(106.5f,106.5f,133.5f,133.5f,-47f,274f,false,paint)
        c.restore()
        if(located){
            paint.style=Paint.Style.FILL
            paint.color=atlas?.pin ?: neon?.pin ?: 0xffa9f6e5.toInt()
            c.drawPath(pin,paint)
            paint.color=atlas?.glyph ?: neon?.pinCenter ?: 0xff1b6267.toInt()
            c.drawCircle(120f,75f,3f,paint)
        }
    }

    companion object {
        @Volatile private var cached: FloatArray? = null
        private fun readSamples(context:Context):FloatArray = cached ?: synchronized(this){
            cached ?: context.assets.open("ava-globe-samples.bin").use { input ->
                val bytes=input.readBytes()
                require(bytes.size%2==0)
                val samples=FloatArray(bytes.size*3/2)
                for (i in bytes.indices step 2){
                    val j=bytes[i+1].toInt() and 255
                    val k=bytes[i].toInt() and 255
                    val lon=Math.toRadians(k*2.0+(j%2)-180.0)
                    val lat=Math.toRadians(90.0-j*2.0)
                    val out=i*3/2
                    samples[out]=(sin(lon)*cos(lat)).toFloat()
                    samples[out+1]=sin(lat).toFloat()
                    samples[out+2]=(cos(lon)*cos(lat)).toFloat()
                }
                samples.also { cached=it }
            }
        }
    }
}
