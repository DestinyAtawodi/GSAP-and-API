import { useState, useEffect, useRef } from 'react'
import './App.css'
import Axios from 'axios'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'

// GSAP plugins must be registered once before use
gsap.registerPlugin(useGSAP, ScrollTrigger)

const BASE_URL = 'https://api.coingecko.com/api/v3'

const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

/* ------------------------------------------------------------------
   Animated "web" background (canvas): dots drift and connect to each
   other when close. Lines also reach out to your mouse.
------------------------------------------------------------------- */
const NetworkBackground = () => {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    const reduce = prefersReducedMotion()
    const LINK_DISTANCE = 140
    const mouse = { x: null, y: null }
    let width = 0
    let height = 0
    let points = []
    let animationId

    const setup = () => {
      const dpr = window.devicePixelRatio || 1
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = width * dpr
      canvas.height = height * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      const count = Math.min(90, Math.floor((width * height) / 16000))
      points = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.4,
        vy: (Math.random() - 0.5) * 0.4,
        r: 1 + Math.random() * 1.5,
        accent: Math.random() < 0.15,
      }))
    }

    const draw = () => {
      ctx.clearRect(0, 0, width, height)

      points.forEach((p) => {
        if (!reduce) {
          p.x += p.vx
          p.y += p.vy
        }
        if (p.x < 0 || p.x > width) p.vx *= -1
        if (p.y < 0 || p.y > height) p.vy *= -1
      })

      for (let i = 0; i < points.length; i++) {
        for (let j = i + 1; j < points.length; j++) {
          const dist = Math.hypot(points[i].x - points[j].x, points[i].y - points[j].y)
          if (dist < LINK_DISTANCE) {
            ctx.strokeStyle = `rgba(60, 60, 67, ${(1 - dist / LINK_DISTANCE) * 0.16})`
            ctx.lineWidth = 1
            ctx.beginPath()
            ctx.moveTo(points[i].x, points[i].y)
            ctx.lineTo(points[j].x, points[j].y)
            ctx.stroke()
          }
        }
      }

      if (mouse.x !== null) {
        points.forEach((p) => {
          const dist = Math.hypot(p.x - mouse.x, p.y - mouse.y)
          if (dist < 160) {
            ctx.strokeStyle = `rgba(230, 170, 0, ${(1 - dist / 160) * 0.45})`
            ctx.beginPath()
            ctx.moveTo(p.x, p.y)
            ctx.lineTo(mouse.x, mouse.y)
            ctx.stroke()
          }
        })
      }

      points.forEach((p) => {
        ctx.fillStyle = p.accent ? 'rgba(240, 175, 0, 0.8)' : 'rgba(60, 60, 67, 0.3)'
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
        ctx.fill()
      })

      if (!reduce) animationId = requestAnimationFrame(draw)
    }

    const onMouseMove = (e) => {
      mouse.x = e.clientX
      mouse.y = e.clientY
    }
    const onMouseOut = (e) => {
      if (!e.relatedTarget) {
        mouse.x = null
        mouse.y = null
      }
    }

    setup()
    draw()
    window.addEventListener('resize', setup)
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseout', onMouseOut)

    return () => {
      cancelAnimationFrame(animationId)
      window.removeEventListener('resize', setup)
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseout', onMouseOut)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 -z-10 w-full h-full pointer-events-none"
      aria-hidden="true"
    />
  )
}

/* ------------------------------------------------------------------
   Sparkline: a tiny 7-day price chart drawn as one SVG line.
   Its size comes from the parent (give the parent a width and height).
------------------------------------------------------------------- */
const Sparkline = ({ prices, up }) => {
  if (!prices || prices.length < 2) return null
  const min = Math.min(...prices)
  const max = Math.max(...prices)
  const range = max - min || 1
  const points = prices
    .map((p, i) => `${(i / (prices.length - 1)) * 100},${30 - ((p - min) / range) * 30}`)
    .join(' ')

  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className="w-full h-full overflow-visible" aria-hidden="true">
      <polyline
        points={points}
        fill="none"
        stroke={up ? '#248a3d' : '#d70015'}
        strokeWidth="1.6"
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}

/* ------------------------------------------------------------------
   CountUp: numbers count up to their value when scrolled into view.
------------------------------------------------------------------- */
const CountUp = ({ value, currency, format }) => {
  const ref = useRef(null)
  const previous = useRef(0)

  useGSAP(
    () => {
      const el = ref.current
      if (value == null) {
        el.textContent = '-'
        return
      }
      if (prefersReducedMotion()) {
        el.textContent = format(value)
        return
      }
      const counter = { n: previous.current }
      gsap.to(counter, {
        n: value,
        duration: 1.6,
        ease: 'power2.out',
        scrollTrigger: { trigger: el, start: 'top 92%', once: true },
        onUpdate: () => {
          el.textContent = format(counter.n)
        },
        onComplete: () => {
          previous.current = value
        },
      })
    },
    { dependencies: [value, currency], revertOnUpdate: true }
  )

  return <span ref={ref}>-</span>
}

const FEATURES = [
  { title: 'Live prices', text: 'Prices come straight from CoinGecko every time you load or refresh the page.' },
  { title: '7-day charts', text: 'Every coin has a small chart so you can see the week at a glance.' },
  { title: 'Search and filter', text: 'Type a name or symbol, or switch to gainers and losers only.' },
  { title: 'Your currency', text: 'Switch between USD, NGN, EUR and GBP without leaving the page.' },
]

const TABS = [
  { id: 'all', label: 'All' },
  { id: 'gainers', label: 'Gainers' },
  { id: 'losers', label: 'Losers' },
]

const FLOAT_POSITIONS = [
  'left-[4%] top-[17%]',
  'right-[4%] top-[20%]',
  'left-[10%] bottom-[12%]',
  'right-[9%] bottom-[14%]',
]

const App = () => {
  const root = useRef(null)
  const [coins, setCoins] = useState([])
  const [search, setSearch] = useState('')
  const [currency, setCurrency] = useState('usd')
  const [tab, setTab] = useState('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [lastUpdated, setLastUpdated] = useState(null)
  const [autoRefresh, setAutoRefresh] = useState(false)
  const [selected, setSelected] = useState(null)
  const [detail, setDetail] = useState({ loading: false, text: '', error: false })

  // ---------- API ----------
  // silent = refresh in the background without the loading state
  const fetchCoins = (silent = false) => {
    if (!silent) setLoading(true)
    setError('')

    Axios.get(`${BASE_URL}/coins/markets`, {
      params: {
        vs_currency: currency,
        order: 'market_cap_desc',
        per_page: 20,
        page: 1,
        sparkline: true,
        price_change_percentage: '7d',
      },
    })
      .then((response) => {
        setCoins(Array.isArray(response.data) ? response.data : [])
        setLastUpdated(new Date())
      })
      .catch(() => {
        if (!silent) setError('Could not load prices. Check your connection, or wait a minute and refresh.')
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    fetchCoins()
  }, [currency])

  // Auto refresh every 60 seconds (the cleanup function stops the timer)
  useEffect(() => {
    if (!autoRefresh) return
    const id = setInterval(() => fetchCoins(true), 60000)
    return () => clearInterval(id)
  }, [autoRefresh, currency])

  // Path parameter: /coins/{id} gives one coin's full details
  const openCoin = (coin) => {
    setSelected(coin)
    setDetail({ loading: true, text: '', error: false })

    Axios.get(`${BASE_URL}/coins/${coin.id}`, {
      params: {
        localization: false,
        tickers: false,
        market_data: false,
        community_data: false,
        developer_data: false,
        sparkline: false,
      },
    })
      .then((response) => {
        const plain = (response.data.description?.en || '').replace(/<[^>]+>/g, '')
        setDetail({ loading: false, text: plain, error: false })
      })
      .catch(() => setDetail({ loading: false, text: '', error: true }))
  }

  // Close the pop-up with the Escape key
  useEffect(() => {
    if (!selected) return
    const onKey = (e) => {
      if (e.key === 'Escape') setSelected(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selected])

  // ---------- GSAP: page-level animation (runs once) ----------
  useGSAP(
    () => {
      if (prefersReducedMotion()) return

      // 1. Intro: headline words slide up out of a mask, then tagline and button
      gsap
        .timeline({ defaults: { ease: 'power3.out' } })
        .from('.hero-word', { yPercent: 110, duration: 1, stagger: 0.12, ease: 'power4.out' })
        .from('.hero-tagline', { y: 30, opacity: 0, duration: 0.9 }, '-=0.6')
        .from('.hero-cta', { y: 20, opacity: 0, duration: 0.7 }, '-=0.5')

      // 2. Scroll: the hero (and its floating cards) fade and lift away
      gsap.to(['.hero-content', '.hero-floaters'], {
        opacity: 0,
        y: -100,
        scale: 0.95,
        ease: 'none',
        scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom 20%', scrub: true },
      })

      // 3. Scroll progress bar at the top of the page
      gsap.fromTo(
        '.scroll-progress',
        { scaleX: 0 },
        { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } }
      )

      // 4. Scroll reveal: anything with class "reveal" rises in
      gsap.utils.toArray('.reveal').forEach((el) => {
        gsap.from(el, {
          y: 60,
          opacity: 0,
          duration: 0.9,
          ease: 'power3.out',
          clearProps: 'transform', // so the CSS hover lift still works afterwards
          scrollTrigger: { trigger: el, start: 'top 88%' },
        })
      })

      // 5. Scroll reveal for groups: "reveal-item" children come in one by one
      gsap.utils.toArray('.reveal-group').forEach((group) => {
        gsap.from(group.querySelectorAll('.reveal-item'), {
          y: 50,
          opacity: 0,
          duration: 0.8,
          stagger: 0.12,
          ease: 'power3.out',
          clearProps: 'transform',
          scrollTrigger: { trigger: group, start: 'top 85%' },
        })
      })
    },
    { scope: root }
  )

  // ---------- GSAP: ticker and floating cards (start once data arrives) ----------
  const hasCoins = coins.length > 0
  useGSAP(
    () => {
      if (!hasCoins || prefersReducedMotion()) return

      // The ticker holds the list twice, so sliding left by 50% loops seamlessly
      gsap.to('.ticker-track', { xPercent: -50, duration: 45, ease: 'none', repeat: -1 })

      gsap.from('.float-card', { opacity: 0, scale: 0.8, duration: 0.9, stagger: 0.15, delay: 0.6, ease: 'back.out(1.6)' })
      gsap.utils.toArray('.float-card').forEach((card, i) => {
        gsap.to(card, {
          y: i % 2 ? 14 : -14,
          duration: 2.4 + i * 0.4,
          ease: 'sine.inOut',
          yoyo: true,
          repeat: -1,
        })
      })
    },
    { dependencies: [hasCoins], scope: root }
  )

  // ---------- GSAP: table rows stagger in whenever new data arrives ----------
  useGSAP(
    () => {
      if (loading) return
      ScrollTrigger.refresh() // page height changed, so recalculate trigger positions
      const rows = gsap.utils.toArray('.coin-row')
      if (prefersReducedMotion() || rows.length === 0) return
      gsap.from(rows, { opacity: 0, y: 14, duration: 0.5, stagger: 0.03, ease: 'power2.out' })
    },
    { dependencies: [loading], scope: root }
  )

  // ---------- GSAP: pop-up animation ----------
  useGSAP(
    () => {
      if (!selected || prefersReducedMotion()) return
      gsap.from('.modal-backdrop', { opacity: 0, duration: 0.25 })
      gsap.from('.modal-card', { y: 40, scale: 0.94, opacity: 0, duration: 0.45, ease: 'back.out(1.4)' })
    },
    { dependencies: [selected?.id], scope: root }
  )

  // ---------- helpers ----------
  const formatPrice = (price) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency.toUpperCase(),
      maximumFractionDigits: price < 1 ? 6 : price >= 1000 ? 0 : 2,
    }).format(price)

  const formatCap = (cap) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency.toUpperCase(),
      notation: 'compact',
      maximumFractionDigits: 2,
    }).format(cap)

  const formatNumber = (n) =>
    new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(n)

  const formatPct = (n) => (n == null ? '-' : `${n >= 0 ? '+' : ''}${n.toFixed(2)}%`)
  const changeColor = (n) => ((n ?? 0) >= 0 ? 'text-[#248a3d]' : 'text-[#d70015]')

  const filteredCoins = coins
    .filter(
      (coin) =>
        coin.name.toLowerCase().includes(search.toLowerCase()) ||
        coin.symbol.toLowerCase().includes(search.toLowerCase())
    )
    .filter((coin) => {
      const change = coin.price_change_percentage_24h ?? 0
      if (tab === 'gainers') return change >= 0
      if (tab === 'losers') return change < 0
      return true
    })

  // numbers for the stats cards and movers, worked out from the same API data
  const topCoin = coins[0]
  const totalCap = coins.reduce((sum, coin) => sum + coin.market_cap, 0)
  const gainers = coins.filter((coin) => (coin.price_change_percentage_24h ?? 0) >= 0).length
  const ranked = [...coins].sort(
    (a, b) => (b.price_change_percentage_24h ?? 0) - (a.price_change_percentage_24h ?? 0)
  )
  const best = ranked[0]
  const moverGroups = [
    { title: 'Top gainers (24h)', list: ranked.slice(0, 3) },
    { title: 'Biggest drops (24h)', list: ranked.slice(-3).reverse() },
  ]

  const steps = [
    {
      title: 'Request',
      text: 'Your browser asks CoinGecko for the top coins using a GET request with query parameters.',
      code: `GET /coins/markets?vs_currency=${currency}&per_page=20`,
    },
    {
      title: 'Response',
      text: 'CoinGecko replies with JSON: a list of coins with prices, changes and chart data.',
      code: '[{ id, name, current_price, ... }]',
    },
    {
      title: 'Display',
      text: 'React saves that list in state and turns it into the cards, charts and table on this page.',
      code: 'setCoins(response.data)',
    },
  ]

  return (
    <div ref={root} className="relative overflow-x-clip">
      <NetworkBackground />

      {/* Scroll progress bar */}
      <div
        className="scroll-progress fixed top-0 inset-x-0 h-[3px] bg-[#FFD60A] origin-left z-30"
        style={{ transform: 'scaleX(0)' }}
        aria-hidden="true"
      />

      {/* Nav */}
      <nav className="glass fixed top-4 inset-x-0 mx-auto w-[min(92%,44rem)] z-20 rounded-full px-5 py-2.5 flex items-center justify-between">
        <span className="font-bold tracking-tight">ADEV</span>
        <div className="flex items-center gap-5 text-sm font-medium">
          <a href="#features" className="hidden sm:inline text-[#6e6e73] hover:text-[#1d1d1f] transition-colors">
            Features
          </a>
          <a href="#how" className="hidden sm:inline text-[#6e6e73] hover:text-[#1d1d1f] transition-colors">
            How it works
          </a>
          <a href="#market" className="bg-[#FFD60A] hover:bg-[#FFCC00] transition-colors rounded-full px-4 py-1.5">
            Live prices
          </a>
        </div>
      </nav>

      {/* Hero */}
      <header className="hero relative min-h-screen flex items-center justify-center px-6 text-center">
        {hasCoins && (
          <div className="hero-floaters absolute inset-0 pointer-events-none hidden xl:block" aria-hidden="true">
            {coins.slice(0, 4).map((coin, i) => (
              <div
                key={coin.id}
                className={`float-card glass absolute rounded-2xl px-4 py-3 flex items-center gap-3 ${FLOAT_POSITIONS[i]}`}
              >
                <img src={coin.image} alt="" className="w-8 h-8" />
                <div>
                  <p className="text-sm font-semibold uppercase">{coin.symbol}</p>
                  <p className="text-sm tabular-nums text-[#6e6e73]">{formatPrice(coin.current_price)}</p>
                </div>
                <p className={`text-sm font-semibold tabular-nums ${changeColor(coin.price_change_percentage_24h)}`}>
                  {formatPct(coin.price_change_percentage_24h)}
                </p>
              </div>
            ))}
          </div>
        )}

        <div className="hero-content max-w-4xl">
          <h1 className="text-5xl sm:text-7xl md:text-8xl font-semibold tracking-tighter leading-[1.02]">
            {['ADEV', 'Crypto', 'Tracker'].map((word) => (
              <span key={word} className="inline-block overflow-hidden align-bottom pb-[0.1em] mr-[0.25em] last:mr-0">
                <span className="hero-word inline-block">{word}</span>
              </span>
            ))}
          </h1>
          <p className="hero-tagline mt-6 text-xl md:text-2xl text-[#6e6e73] font-medium">
            Reliable live data for the coins that move the market.
          </p>
          <a
            href="#market"
            className="hero-cta inline-block mt-10 bg-[#FFD60A] hover:bg-[#FFCC00] transition-colors text-[#1d1d1f] font-semibold rounded-full px-8 py-3.5"
          >
            View the market
          </a>
        </div>
      </header>

      {/* Ticker */}
      {hasCoins && (
        <div className="reveal ticker glass overflow-hidden w-[92%] max-w-6xl mx-auto rounded-full">
          <div className="ticker-track flex w-max py-3">
            {[...coins, ...coins].map((coin, i) => (
              <div key={`${coin.id}-${i}`} className="flex items-center gap-2 pr-10 whitespace-nowrap text-sm">
                <img src={coin.image} alt="" className="w-5 h-5" />
                <span className="font-semibold uppercase">{coin.symbol}</span>
                <span className="tabular-nums text-[#6e6e73]">{formatPrice(coin.current_price)}</span>
                <span className={`tabular-nums font-medium ${changeColor(coin.price_change_percentage_24h)}`}>
                  {formatPct(coin.price_change_percentage_24h)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Stats */}
      <section className="px-4 py-24">
        <div className="max-w-5xl mx-auto">
          <h2 className="reveal text-3xl md:text-4xl font-semibold tracking-tight text-center mb-10">
            The market right now
          </h2>
          <div className="reveal-group grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="reveal-item glass glass-hover rounded-3xl p-5 text-center">
              <p className="text-sm text-[#6e6e73]">{topCoin ? `${topCoin.name} price` : 'Top coin price'}</p>
              <p className="mt-2 text-xl md:text-2xl font-semibold tracking-tight tabular-nums break-words">
                <CountUp value={topCoin ? topCoin.current_price : null} currency={currency} format={formatPrice} />
              </p>
            </div>
            <div className="reveal-item glass glass-hover rounded-3xl p-5 text-center">
              <p className="text-sm text-[#6e6e73]">Top 20 market cap</p>
              <p className="mt-2 text-xl md:text-2xl font-semibold tracking-tight tabular-nums break-words">
                <CountUp value={coins.length ? totalCap : null} currency={currency} format={formatCap} />
              </p>
            </div>
            <div className="reveal-item glass glass-hover rounded-3xl p-5 text-center">
              <p className="text-sm text-[#6e6e73]">Rising in 24h</p>
              <p className="mt-2 text-xl md:text-2xl font-semibold tracking-tight tabular-nums">
                <CountUp
                  value={coins.length ? gainers : null}
                  currency={currency}
                  format={(n) => `${Math.round(n)} of ${coins.length}`}
                />
              </p>
            </div>
            <div className="reveal-item glass glass-hover rounded-3xl p-5 text-center">
              <p className="text-sm text-[#6e6e73]">Best performer (24h)</p>
              <p className="mt-2 text-xl md:text-2xl font-semibold tracking-tight tabular-nums">
                {best ? (
                  <>
                    <span className="uppercase">{best.symbol}</span>{' '}
                    <span className={changeColor(best.price_change_percentage_24h)}>
                      {formatPct(best.price_change_percentage_24h)}
                    </span>
                  </>
                ) : (
                  '-'
                )}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="px-4 py-24 scroll-mt-4">
        <div className="max-w-5xl mx-auto">
          <h2 className="reveal text-3xl md:text-4xl font-semibold tracking-tight text-center mb-10">
            Everything you need to check the market
          </h2>
          <div className="reveal-group grid gap-4 sm:grid-cols-2">
            {FEATURES.map((feature) => (
              <div key={feature.title} className="reveal-item glass glass-hover rounded-3xl p-6">
                <h3 className="text-lg font-semibold tracking-tight">{feature.title}</h3>
                <p className="mt-2 text-[#6e6e73] leading-relaxed">{feature.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="px-4 py-24 scroll-mt-4">
        <div className="max-w-5xl mx-auto">
          <h2 className="reveal text-3xl md:text-4xl font-semibold tracking-tight text-center mb-3">
            How ADEV gets your data
          </h2>
          <p className="reveal text-center text-[#6e6e73] mb-10">Three steps, every time you open the page.</p>
          <div className="reveal-group grid gap-4 md:grid-cols-3">
            {steps.map((step, i) => (
              <div key={step.title} className="reveal-item glass glass-hover rounded-3xl p-6">
                <span className="inline-flex w-9 h-9 items-center justify-center rounded-full bg-[#FFD60A] font-semibold">
                  {i + 1}
                </span>
                <h3 className="mt-4 text-lg font-semibold tracking-tight">{step.title}</h3>
                <p className="mt-2 text-[#6e6e73] leading-relaxed">{step.text}</p>
                <code className="mt-4 block rounded-xl bg-black/5 px-3 py-2 text-xs break-all">{step.code}</code>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Movers */}
      {coins.length > 0 && (
        <section className="px-4 py-24">
          <div className="max-w-5xl mx-auto">
            <h2 className="reveal text-3xl md:text-4xl font-semibold tracking-tight text-center mb-10">
              Today's movers
            </h2>
            <div className="reveal-group grid gap-4 md:grid-cols-2">
              {moverGroups.map((group) => (
                <div key={group.title} className="reveal-item glass rounded-3xl p-6">
                  <h3 className="font-semibold tracking-tight mb-3">{group.title}</h3>
                  <ul>
                    {group.list.map((coin) => (
                      <li key={coin.id}>
                        <button
                          onClick={() => openCoin(coin)}
                          className="w-full flex items-center gap-3 py-2.5 px-2 -mx-2 rounded-xl hover:bg-white/70 transition-colors text-left"
                        >
                          <img src={coin.image} alt="" className="w-7 h-7" />
                          <span className="flex-1 font-medium">{coin.name}</span>
                          <span className={`font-semibold tabular-nums ${changeColor(coin.price_change_percentage_24h)}`}>
                            {formatPct(coin.price_change_percentage_24h)}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Market */}
      <main id="market" className="px-4 py-24 scroll-mt-4">
        <section className="reveal glass max-w-5xl mx-auto rounded-3xl p-4 sm:p-6">
          <div className="flex items-center justify-between mb-4 gap-3">
            <div className="flex items-center gap-3">
              <h2 className="text-2xl font-semibold tracking-tight">Market</h2>
              <span className="relative flex h-2.5 w-2.5" title="Live data">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#FFD60A] opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#FFD60A]" />
              </span>
            </div>
            {lastUpdated && (
              <p className="text-sm text-[#6e6e73]">
                Updated {lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-3 mb-4">
            <input
              type="text"
              placeholder="Search by name or symbol"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 bg-white/80 rounded-full px-5 py-2.5 outline-none placeholder:text-[#8e8e93]"
            />
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="bg-white/80 rounded-full px-4 py-2.5"
            >
              <option value="usd">USD</option>
              <option value="ngn">NGN</option>
              <option value="eur">EUR</option>
              <option value="gbp">GBP</option>
            </select>
            <button
              onClick={() => fetchCoins()}
              className="bg-[#FFD60A] hover:bg-[#FFCC00] transition-colors font-semibold rounded-full px-6 py-2.5"
            >
              Refresh
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div className="inline-flex bg-black/5 rounded-full p-1">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${
                    tab === t.id ? 'bg-white shadow-sm' : 'text-[#6e6e73]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-sm text-[#6e6e73] cursor-pointer">
              <input type="checkbox" checked={autoRefresh} onChange={(e) => setAutoRefresh(e.target.checked)} />
              Auto-refresh every minute
            </label>
          </div>

          {loading && (
            <div>
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-12 rounded-2xl bg-black/5 animate-pulse mb-2" />
              ))}
            </div>
          )}
          {error && <p className="text-[#d70015] py-8 text-center">{error}</p>}
          {!loading && !error && filteredCoins.length === 0 && (
            <p className="text-[#6e6e73] py-8 text-center">No coins match your search.</p>
          )}

          {!loading && !error && filteredCoins.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="text-sm text-[#6e6e73] border-b border-black/10">
                    <th className="py-2 pr-3 font-medium w-10">#</th>
                    <th className="py-2 font-medium">Coin</th>
                    <th className="py-2 font-medium text-right">Price</th>
                    <th className="py-2 font-medium text-right">24h</th>
                    <th className="py-2 pl-6 font-medium text-right hidden md:table-cell">7d chart</th>
                    <th className="py-2 pl-4 font-medium text-right hidden sm:table-cell">Market cap</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCoins.map((coin) => {
                    const sparkPrices = coin.sparkline_in_7d?.price
                    const weekUp = sparkPrices ? sparkPrices[sparkPrices.length - 1] >= sparkPrices[0] : true
                    return (
                      <tr
                        key={coin.id}
                        onClick={() => openCoin(coin)}
                        className="coin-row cursor-pointer border-b border-black/5 last:border-0 hover:bg-white/60 transition-colors"
                      >
                        <td className="py-3 pr-3 text-[#6e6e73]">{coin.market_cap_rank}</td>
                        <td className="py-3">
                          <button className="flex items-center gap-3 text-left">
                            <img src={coin.image} alt="" className="w-7 h-7" />
                            <span className="font-semibold">{coin.name}</span>
                            <span className="text-sm text-[#6e6e73] uppercase hidden sm:inline">{coin.symbol}</span>
                          </button>
                        </td>
                        <td className="py-3 text-right font-medium tabular-nums">{formatPrice(coin.current_price)}</td>
                        <td className={`py-3 text-right font-medium tabular-nums ${changeColor(coin.price_change_percentage_24h)}`}>
                          {formatPct(coin.price_change_percentage_24h)}
                        </td>
                        <td className="py-3 pl-6 hidden md:table-cell">
                          <div className="w-28 h-8 ml-auto">
                            <Sparkline prices={sparkPrices} up={weekUp} />
                          </div>
                        </td>
                        <td className="py-3 pl-4 text-right tabular-nums text-[#6e6e73] hidden sm:table-cell">
                          {formatCap(coin.market_cap)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      {/* Footer */}
      <footer className="reveal px-4 pb-12 text-center">
        <p className="font-semibold tracking-tight">ADEV Crypto Tracker</p>
        <p className="text-sm text-[#6e6e73] mt-1">Prices from CoinGecko. Built with React, GSAP, Axios and Tailwind.</p>
        <p className="text-xs text-[#8e8e93] mt-3">For information only, not financial advice.</p>
      </footer>

      {/* Coin detail pop-up */}
      {selected && (
        <div
          className="modal-backdrop fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/25 backdrop-blur-sm"
          onClick={() => setSelected(null)}
        >
          <div
            className="modal-card glass-strong w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl p-6"
            role="dialog"
            aria-modal="true"
            aria-label={`${selected.name} details`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <img src={selected.image} alt="" className="w-10 h-10" />
                <div>
                  <h3 className="text-xl font-semibold tracking-tight">{selected.name}</h3>
                  <p className="text-sm text-[#6e6e73] uppercase">
                    {selected.symbol} · Rank {selected.market_cap_rank}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelected(null)}
                aria-label="Close"
                className="w-9 h-9 rounded-full bg-black/5 hover:bg-black/10 transition-colors text-lg leading-none"
              >
                ×
              </button>
            </div>

            <div className="mt-5 flex items-end justify-between gap-4">
              <p className="text-3xl font-semibold tracking-tight tabular-nums">{formatPrice(selected.current_price)}</p>
              <div className="text-right text-sm tabular-nums">
                <p className={changeColor(selected.price_change_percentage_24h)}>
                  {formatPct(selected.price_change_percentage_24h)} (24h)
                </p>
                <p className={changeColor(selected.price_change_percentage_7d_in_currency)}>
                  {formatPct(selected.price_change_percentage_7d_in_currency)} (7d)
                </p>
              </div>
            </div>

            <div className="mt-4 h-28">
              <Sparkline
                prices={selected.sparkline_in_7d?.price}
                up={(selected.price_change_percentage_7d_in_currency ?? 0) >= 0}
              />
            </div>

            <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
              {[
                ['24h high', formatPrice(selected.high_24h)],
                ['24h low', formatPrice(selected.low_24h)],
                ['All-time high', formatPrice(selected.ath)],
                ['Market cap', formatCap(selected.market_cap)],
                ['24h volume', formatCap(selected.total_volume)],
                ['Circulating supply', `${formatNumber(selected.circulating_supply)} ${selected.symbol.toUpperCase()}`],
              ].map(([label, value]) => (
                <div key={label} className="rounded-2xl bg-black/5 px-3 py-2.5">
                  <dt className="text-[#6e6e73]">{label}</dt>
                  <dd className="font-semibold tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-5">
              <h4 className="font-semibold mb-1">About</h4>
              {detail.loading && <div className="h-16 rounded-2xl bg-black/5 animate-pulse" />}
              {detail.error && <p className="text-sm text-[#6e6e73]">Could not load the description right now.</p>}
              {!detail.loading && !detail.error && (
                <p className="text-sm text-[#6e6e73] leading-relaxed">
                  {detail.text
                    ? detail.text.length > 420
                      ? `${detail.text.slice(0, 420)}...`
                      : detail.text
                    : 'No description available.'}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default App