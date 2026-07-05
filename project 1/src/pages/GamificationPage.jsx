import { useState, useEffect, useMemo, useRef } from 'react'
import { useAppContext, computeStreak } from '../context/AppContext'
import {
  LEVELS, getLevelInfo, computeTotalXP, computeTotalCoins,
  ACHIEVEMENTS, DAILY_QUESTS, WEEKLY_CHALLENGES,
  SKILL_BRANCHES, STORE_ITEMS, getWeekDates, RARITY,
} from '../context/gamificationUtils'
import './Pages.css'
import './GamificationPage.css'

/* ── Shared progress bar ──────────────────────────────────────────── */
function ProgBar({ pct, color = 'var(--teal)', height = 7, radius = 4 }) {
  return (
    <div className="gam-prog-track" style={{ height, borderRadius: radius }}>
      <div
        className="gam-prog-fill"
        style={{ width: `${Math.min(100, pct)}%`, background: color, height: '100%', borderRadius: radius }}
      />
    </div>
  )
}

/* ── Profile Rank Card ────────────────────────────────────────────── */
function ProfileRankCard({ totalXP, totalCoins, streak, levelInfo, user, gamification }) {
  const { current: lv, next, pct, inLevel, needed } = levelInfo
  const R     = 54
  const circ  = 2 * Math.PI * R
  const earned = (gamification?.purchasedRewards || [])
  const equip  = gamification?.equippedBadge
  const earnedBadges = STORE_ITEMS.filter(i => i.type === 'badge' && earned.includes(i.id))

  return (
    <div className="gam-profile-card">
      <div className="gam-profile-left">
        {/* Level ring */}
        <div className="gam-ring-wrap">
          <svg width="150" height="150" viewBox="0 0 120 120">
            <circle cx="60" cy="60" r={R} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="10" />
            <circle cx="60" cy="60" r={R} fill="none" stroke="url(#xpGrad)" strokeWidth="10"
              strokeDasharray={circ}
              strokeDashoffset={circ * (1 - pct / 100)}
              strokeLinecap="round" transform="rotate(-90 60 60)"
              style={{ transition: 'stroke-dashoffset 1.4s cubic-bezier(.4,0,.2,1)' }} />
            <defs>
              <linearGradient id="xpGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%"   stopColor={lv.color} />
                <stop offset="100%" stopColor="#39ff9a" />
              </linearGradient>
            </defs>
          </svg>
          <div className="gam-ring-inner">
            <div className="gam-avatar-lg" style={{ background: `linear-gradient(135deg, ${lv.color}, #39ff9a)` }}>
              {user?.avatar || '?'}
            </div>
            <div className="gam-ring-lv" style={{ color: lv.color }}>
              {lv.emoji} Lv.{lv.level}
            </div>
          </div>
        </div>
      </div>

      <div className="gam-profile-right">
        <div className="gam-profile-name">{user?.name || 'Student'}</div>
        <div className="gam-profile-title" style={{ color: lv.color }}>{lv.title}</div>

        <div className="gam-xp-row">
          <span className="gam-xp-label">To Level {next ? next.level : lv.level}</span>
          <span className="gam-xp-nums">{inLevel.toLocaleString()} / {needed.toLocaleString()} XP</span>
        </div>
        <ProgBar pct={pct} color={lv.color} height={8} />
        <div className="gam-xp-pct">{pct}% complete</div>

        {/* Stat chips */}
        <div className="gam-chips-row">
          <div className="gam-chip"><span>⚡</span><span>{totalXP.toLocaleString()} XP</span></div>
          <div className="gam-chip gam-chip-coin"><span>🪙</span><span>{totalCoins} coins</span></div>
          <div className="gam-chip gam-chip-streak">
            <span>{streak > 0 ? '🔥' : '💤'}</span>
            <span>{streak > 0 ? `${streak}d streak` : 'No streak'}</span>
          </div>
        </div>

        {/* Earned badges */}
        {earnedBadges.length > 0 && (
          <div className="gam-equipped-row">
            <span className="gam-equipped-label">Badges:</span>
            {earnedBadges.map(b => (
              <span key={b.id}
                className={`gam-eq-badge${equip === b.id ? ' active' : ''}`}
                title={b.title}
                style={equip === b.id ? { '--badge-color': b.accent || 'var(--teal)' } : {}}
              >{b.icon}</span>
            ))}
          </div>
        )}
      </div>

      {/* Decorative glow */}
      <div className="gam-profile-glow" style={{ background: `radial-gradient(ellipse at 0% 50%, ${lv.color}18, transparent 60%)` }} />
    </div>
  )
}

/* ── Daily Quests ─────────────────────────────────────────────────── */
function DailyQuestsSection({ state, gamification, claimDailyQuest, triggerGamToast }) {
  const today   = new Date().toISOString().slice(0, 10)
  const claimed = (gamification?.dailyQuestsClaimed || []).filter(x => x.date === today).map(x => x.questId)
  const done    = claimed.length

  return (
    <div className="gam-section">
      <div className="gam-section-hdr">
        <div>
          <h2 className="gam-section-title">⚡ Daily Quests</h2>
          <p className="gam-section-sub">Resets every day at midnight</p>
        </div>
        <span className="gam-section-badge">{done}/{DAILY_QUESTS.length} done</span>
      </div>

      <div className="gam-quest-grid">
        {DAILY_QUESTS.map(q => {
          const prog    = q.progress(state, today)
          const isFull  = prog >= q.target
          const isClaim = claimed.includes(q.id)
          const pct     = Math.min(100, Math.round((prog / q.target) * 100))
          return (
            <div key={q.id} className={`gam-quest-card${isClaim ? ' gam-quest-done' : isFull ? ' gam-quest-ready' : ''}`}>
              <div className="gam-quest-top">
                <span className="gam-quest-ico">{q.icon}</span>
                <div className="gam-quest-info">
                  <div className="gam-quest-name">{q.title}</div>
                  <div className="gam-quest-desc">{q.desc}</div>
                </div>
                <div className="gam-quest-chips">
                  <span className="gam-rchip gam-rchip-xp">+{q.xp} XP</span>
                  <span className="gam-rchip gam-rchip-coin">+{q.coins}🪙</span>
                </div>
              </div>
              <div className="gam-quest-bot">
                <ProgBar pct={pct} color={isClaim ? '#14d6b8' : isFull ? '#39ff9a' : '#14d6b8'} height={5} />
                <div className="gam-quest-status">
                  <span className="gam-quest-prog-txt">{prog} / {q.target}</span>
                  {isClaim
                    ? <span className="gam-claimed-lbl">✓ Claimed</span>
                    : isFull
                      ? <button className="gam-claim-btn" onClick={() => {
                          claimDailyQuest(q.id, q.xp, q.coins)
                          triggerGamToast({ icon: '⚡', label: q.title, msg: `+${q.xp} XP · +${q.coins} 🪙` })
                        }}>Claim →</button>
                      : <span className="gam-pct-txt">{pct}%</span>
                  }
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/* ── Weekly Challenges ────────────────────────────────────────────── */
function WeeklyChallengesSection({ state, gamification, claimWeeklyChallenge, triggerGamToast }) {
  const weekDates = useMemo(() => getWeekDates(), [])
  const weekKey   = weekDates[0]
  const claimed   = (gamification?.weeklyClaimed || []).filter(x => x.weekKey === weekKey).map(x => x.questId)
  const done      = claimed.length

  return (
    <div className="gam-section">
      <div className="gam-section-hdr">
        <div>
          <h2 className="gam-section-title">📆 Weekly Challenges</h2>
          <p className="gam-section-sub">Resets every Monday</p>
        </div>
        <span className="gam-section-badge">{done}/{WEEKLY_CHALLENGES.length} done</span>
      </div>

      <div className="gam-weekly-grid">
        {WEEKLY_CHALLENGES.map(wc => {
          const prog    = wc.progress(state, weekDates)
          const isFull  = prog >= wc.target
          const isClaim = claimed.includes(wc.id)
          const pct     = Math.min(100, Math.round((prog / wc.target) * 100))
          return (
            <div key={wc.id} className={`gam-weekly-card${isClaim ? ' gam-quest-done' : isFull ? ' gam-quest-ready' : ''}`}>
              <div className="gam-weekly-top">
                <span className="gam-weekly-ico">{wc.icon}</span>
                <div className="gam-weekly-info">
                  <div className="gam-weekly-name">{wc.title}</div>
                  <div className="gam-weekly-desc">{wc.desc}</div>
                </div>
                <div className="gam-quest-chips">
                  <span className="gam-rchip gam-rchip-xp">+{wc.xp}</span>
                  <span className="gam-rchip gam-rchip-coin">+{wc.coins}🪙</span>
                </div>
              </div>
              <div style={{ marginTop: 12 }}>
                <div className="gam-quest-status" style={{ marginBottom: 6 }}>
                  <span className="gam-quest-prog-txt">{prog} / {wc.target}</span>
                  {isClaim
                    ? <span className="gam-claimed-lbl">✓ Claimed</span>
                    : isFull
                      ? <button className="gam-claim-btn" onClick={() => {
                          claimWeeklyChallenge(wc.id, wc.xp, wc.coins, weekKey)
                          triggerGamToast({ icon: '📆', label: wc.title, msg: `+${wc.xp} XP · +${wc.coins} 🪙` })
                        }}>Claim →</button>
                      : <span className="gam-pct-txt" style={{ color: '#a855f7' }}>{pct}%</span>
                  }
                </div>
                <ProgBar pct={pct} color={isClaim ? '#14d6b8' : isFull ? '#39ff9a' : '#a855f7'} height={6} />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/* ── Achievements Section ─────────────────────────────────────────── */
function AchievementsSection({ state, streak, currentLevel, gamification, earnAchievement, triggerGamToast }) {
  const [filter, setFilter] = useState('All')
  const earned    = gamification?.achievementsEarned || []
  const mountedRef = useRef(false)
  const cats      = ['All', 'Tasks', 'Focus', 'Streak', 'Exams', 'Notes', 'Levels']

  // Auto-detect and award newly unlocked achievements
  useEffect(() => {
    const newlyEarned = ACHIEVEMENTS.filter(a =>
      !earned.includes(a.id) && a.check(state, streak, currentLevel)
    )
    newlyEarned.forEach(a => earnAchievement(a.id, a.xp, a.coins))
    if (mountedRef.current && newlyEarned.length > 0) {
      const a = newlyEarned[0]
      triggerGamToast({ icon: a.icon, label: 'Badge Unlocked!', msg: a.title })
    }
    mountedRef.current = true
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [(state.tasks||[]).length, (state.focusSessions||[]).length, (state.exams||[]).length, (state.notes||[]).length, streak, currentLevel])

  const filtered = filter === 'All' ? ACHIEVEMENTS : ACHIEVEMENTS.filter(a => a.cat === filter)

  return (
    <div className="gam-section">
      <div className="gam-section-hdr">
        <div>
          <h2 className="gam-section-title">🏅 Achievements</h2>
          <p className="gam-section-sub">{earned.length} of {ACHIEVEMENTS.length} unlocked</p>
        </div>
      </div>

      <div className="gam-filter-row">
        {cats.map(c => (
          <button key={c} className={`gam-filter-btn${filter === c ? ' active' : ''}`} onClick={() => setFilter(c)}>{c}</button>
        ))}
      </div>

      <div className="gam-badge-grid">
        {filtered.map(a => {
          const isEarned = earned.includes(a.id)
          const rar      = RARITY[a.rarity]
          return (
            <div key={a.id}
              className={`gam-badge-card${isEarned ? ' earned' : ''}`}
              style={isEarned ? { borderColor: rar.color, boxShadow: `0 0 20px ${rar.glow}` } : {}}
            >
              <div className="gam-badge-ico-wrap" style={isEarned ? { background: `${rar.color}18` } : {}}>
                <span className="gam-badge-ico">{isEarned ? a.icon : '🔒'}</span>
              </div>
              <div className="gam-badge-body">
                <div className="gam-badge-name">{a.title}</div>
                <div className="gam-badge-desc">{a.desc}</div>
                <div className="gam-badge-foot">
                  <span className="gam-rarity-lbl" style={{ color: rar.color }}>{rar.label}</span>
                  {isEarned
                    ? <span className="gam-earned-tag">✓ EARNED</span>
                    : <span className="gam-reward-preview">+{a.xp}XP · +{a.coins}🪙</span>
                  }
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/* ── Skill Tree Section ───────────────────────────────────────────── */
function SkillTreeSection({ state, streak }) {
  return (
    <div className="gam-section">
      <div className="gam-section-hdr">
        <div>
          <h2 className="gam-section-title">🌳 Skill Tree</h2>
          <p className="gam-section-sub">Your study growth path — unlock nodes by studying</p>
        </div>
      </div>

      <div className="gam-skill-tree">
        {SKILL_BRANCHES.map(branch => {
          const unlocked = branch.nodes.filter(n => n.check(state, streak)).length
          return (
            <div key={branch.id} className="gam-branch">
              <div className="gam-branch-hdr">
                <span className="gam-branch-icon">{branch.icon}</span>
                <span className="gam-branch-label" style={{ color: branch.color }}>{branch.label}</span>
                <span className="gam-branch-prog">{unlocked}/{branch.nodes.length}</span>
              </div>
              <div className="gam-branch-nodes">
                {branch.nodes.map((node, ni) => {
                  const isUnlocked = node.check(state, streak)
                  const prevOk     = ni === 0 || branch.nodes[ni - 1].check(state, streak)
                  return (
                    <div key={node.id} className="gam-node-wrap">
                      {ni > 0 && (
                        <div className="gam-connector"
                          style={{ background: prevOk ? branch.color : 'var(--border)' }} />
                      )}
                      <div
                        className={`gam-node${isUnlocked ? ' unlocked' : ''}`}
                        style={isUnlocked ? {
                          borderColor: branch.color,
                          background: `${branch.color}15`,
                          boxShadow: `0 0 16px ${branch.color}28`,
                        } : {}}
                        title={node.desc}
                      >
                        <span className="gam-node-ico">{isUnlocked ? '✅' : '🔒'}</span>
                        <div className="gam-node-title">{node.title}</div>
                        <div className="gam-node-req">{node.desc}</div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/* ── Reward Store ─────────────────────────────────────────────────── */
function RewardStoreSection({ totalCoins, gamification, purchaseStoreItem, equipBadge, triggerGamToast }) {
  const purchased = gamification?.purchasedRewards || []
  const equipped  = gamification?.equippedBadge
  const [feedback, setFeedback] = useState(null)

  const showFeedback = (msg) => {
    setFeedback(msg)
    setTimeout(() => setFeedback(null), 2400)
  }

  const handleAction = (item) => {
    if (item.comingSoon) return
    if (purchased.includes(item.id)) {
      if (item.type === 'badge') {
        const next = equipped === item.id ? null : item.id
        equipBadge(next)
        showFeedback(next ? `${item.icon} Badge equipped!` : `${item.icon} Unequipped`)
      }
      return
    }
    if (totalCoins < item.cost) { showFeedback('Not enough coins 🪙'); return }
    purchaseStoreItem(item.id, item.cost)
    triggerGamToast({ icon: item.icon, label: 'Unlocked!', msg: `${item.title} added to your profile` })
  }

  const typeMap = { badge: 'Profile Badge', theme: 'Theme', reward: 'Reward' }

  return (
    <div className="gam-section">
      <div className="gam-section-hdr">
        <div>
          <h2 className="gam-section-title">🛒 Reward Store</h2>
          {feedback && <span className="gam-store-feedback">{feedback}</span>}
        </div>
        <div className="gam-balance-chip">🪙 {totalCoins} coins</div>
      </div>

      <div className="gam-store-grid">
        {STORE_ITEMS.map(item => {
          const owned  = purchased.includes(item.id)
          const canBuy = !owned && !item.comingSoon && totalCoins >= item.cost
          const isEq   = equipped === item.id
          return (
            <div key={item.id}
              className={`gam-store-card${owned ? ' owned' : ''}${item.comingSoon ? ' soon' : ''}`}
              style={item.accent ? { '--store-c': item.accent } : {}}
            >
              <div className="gam-store-ico">{item.icon}</div>
              <div className="gam-store-type">{typeMap[item.type]}</div>
              <div className="gam-store-name">{item.title}</div>
              <div className="gam-store-desc">{item.desc}</div>
              <div className="gam-store-foot">
                {item.comingSoon
                  ? <span className="gam-soon-lbl">Coming Soon</span>
                  : owned
                    ? <button
                        className={`gam-store-btn gam-btn-owned${isEq ? ' equipped' : ''}`}
                        onClick={() => handleAction(item)}
                      >{item.type === 'badge' ? (isEq ? '✓ Equipped' : 'Equip') : '✓ Owned'}</button>
                    : <button
                        className={`gam-store-btn${canBuy ? ' gam-btn-buy' : ' gam-btn-disabled'}`}
                        disabled={!canBuy}
                        onClick={() => handleAction(item)}
                      >
                        <span>🪙 {item.cost}</span>
                      </button>
                }
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/* ── Leaderboard (empty state only — no fake data) ────────────────── */
function LeaderboardSection() {
  return (
    <div className="gam-section">
      <div className="gam-section-hdr">
        <div>
          <h2 className="gam-section-title">🏆 Leaderboard</h2>
          <p className="gam-section-sub">Compare with real study partners</p>
        </div>
      </div>
      <div className="gam-lb-empty">
        <div className="gam-lb-icon">👥</div>
        <div className="gam-lb-title">No study partners yet</div>
        <div className="gam-lb-desc">
          Leaderboards show real XP, streaks, and study hours compared with your friends.
          Only real scores are displayed — no fake rankings, ever.
        </div>
        <button className="btn-ghost" style={{ marginTop: 16 }}>+ Invite Friends (Coming Soon)</button>
      </div>
    </div>
  )
}

/* ── Mini stat bar at top ─────────────────────────────────────────── */
function GamStatBar({ totalXP, totalCoins, streak, levelInfo, bestStreak }) {
  const { current: lv, next, pct } = levelInfo
  return (
    <div className="gam-stat-bar">
      <div className="gam-stat-item">
        <span className="gam-stat-ico" style={{ color: lv.color }}>{lv.emoji}</span>
        <div>
          <div className="gam-stat-val" style={{ color: lv.color }}>Level {lv.level}</div>
          <div className="gam-stat-lbl">{lv.title}</div>
        </div>
      </div>
      <div className="gam-stat-item">
        <span className="gam-stat-ico">⚡</span>
        <div>
          <div className="gam-stat-val">{totalXP.toLocaleString()}</div>
          <div className="gam-stat-lbl">Total XP</div>
        </div>
      </div>
      <div className="gam-stat-item">
        <span className="gam-stat-ico">🔥</span>
        <div>
          <div className="gam-stat-val">{streak}</div>
          <div className="gam-stat-lbl">Day Streak</div>
        </div>
      </div>
      <div className="gam-stat-item">
        <span className="gam-stat-ico">💫</span>
        <div>
          <div className="gam-stat-val">{bestStreak}</div>
          <div className="gam-stat-lbl">Best Streak</div>
        </div>
      </div>
      <div className="gam-stat-item">
        <span className="gam-stat-ico">🪙</span>
        <div>
          <div className="gam-stat-val">{totalCoins}</div>
          <div className="gam-stat-lbl">Coins</div>
        </div>
      </div>
      <div className="gam-stat-item" style={{ flex: 2, minWidth: 140 }}>
        <div style={{ flex: 1 }}>
          <div className="gam-stat-lbl" style={{ marginBottom: 5 }}>
            Level Progress ({pct}%)
            {next && <span style={{ color: 'var(--text3)', marginLeft: 6 }}>→ {next.title}</span>}
          </div>
          <ProgBar pct={pct} color={lv.color} height={6} />
        </div>
      </div>
    </div>
  )
}

/* ── Main Page ────────────────────────────────────────────────────── */
import { computeBestStreak } from '../context/AppContext'

export default function GamificationPage() {
  const {
    state,
    gamToast, triggerGamToast,
    claimDailyQuest, claimWeeklyChallenge,
    earnAchievement, purchaseStoreItem, equipBadge,
  } = useAppContext()

  const streak      = computeStreak(state.focusSessions || [])
  const bestStreak  = computeBestStreak(state.focusSessions || [])
  const gamification= state.gamification || {}
  const bonusXP     = gamification.bonusXP    || 0
  const bonusCoins  = gamification.bonusCoins || 0
  const spentCoins  = gamification.spentCoins || 0

  const totalXP    = useMemo(() => computeTotalXP(state, bonusXP, streak),    [state, bonusXP, streak])
  const totalCoins = useMemo(() => computeTotalCoins(state, bonusCoins, spentCoins), [state, bonusCoins, spentCoins])
  const levelInfo  = useMemo(() => getLevelInfo(totalXP),  [totalXP])
  const currentLv  = levelInfo.current.level

  return (
    <div className="pg-wrap gam-page">
      <div className="pg-header">
        <div>
          <h1 className="pg-title">🎮 <span className="gradient-text">Gamification</span></h1>
          <p className="pg-sub">Level up your study game. Every session earns XP, coins, and achievements.</p>
        </div>
      </div>

      {/* Compact stat bar */}
      <GamStatBar
        totalXP={totalXP} totalCoins={totalCoins}
        streak={streak} bestStreak={bestStreak} levelInfo={levelInfo}
      />

      {/* Profile rank card */}
      <ProfileRankCard
        totalXP={totalXP} totalCoins={totalCoins} streak={streak}
        levelInfo={levelInfo} user={state.user} gamification={gamification}
      />

      {/* Quests + challenges row */}
      <div className="gam-two-col">
        <DailyQuestsSection
          state={state} gamification={gamification}
          claimDailyQuest={claimDailyQuest} triggerGamToast={triggerGamToast}
        />
        <WeeklyChallengesSection
          state={state} gamification={gamification}
          claimWeeklyChallenge={claimWeeklyChallenge} triggerGamToast={triggerGamToast}
        />
      </div>

      {/* Achievements */}
      <AchievementsSection
        state={state} streak={streak} currentLevel={currentLv}
        gamification={gamification} earnAchievement={earnAchievement}
        triggerGamToast={triggerGamToast}
      />

      {/* Skill Tree */}
      <SkillTreeSection state={state} streak={streak} />

      {/* Reward Store */}
      <RewardStoreSection
        totalCoins={totalCoins} gamification={gamification}
        purchaseStoreItem={purchaseStoreItem} equipBadge={equipBadge}
        triggerGamToast={triggerGamToast}
      />

      {/* Leaderboard */}
      <LeaderboardSection />
    </div>
  )
}
