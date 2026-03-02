'use client'

import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { callAIAgent, uploadFiles } from '@/lib/aiAgent'
import {
  listSchedules,
  getScheduleLogs,
  pauseSchedule,
  resumeSchedule,
  cronToHuman,
  triggerScheduleNow,
  updateScheduleMessage,
} from '@/lib/scheduler'
import type { Schedule, ExecutionLog } from '@/lib/scheduler'
import {
  FiBarChart2,
  FiArchive,
  FiSettings,
  FiSend,
  FiPlay,
  FiChevronDown,
  FiChevronUp,
  FiClock,
  FiTrendingUp,
  FiMapPin,
  FiUsers,
  FiDollarSign,
  FiTarget,
  FiAlertTriangle,
  FiCheckCircle,
  FiXCircle,
  FiMail,
  FiRefreshCw,
  FiCalendar,
  FiActivity,
  FiZap,
  FiCheck,
  FiInfo,
  FiEdit3,
  FiStar,
  FiGrid,
  FiFilter,
  FiDatabase,
  FiUpload,
  FiExternalLink,
} from 'react-icons/fi'

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------
const MANAGER_AGENT_ID = '69a079f5f49e0d1a9c6e07dc'
const EMAIL_AGENT_ID = '69a07a1a6e827eaf7ecbd002'
const INITIAL_SCHEDULE_ID = '69a07a0a25d4d77f732e6c02'
const RAG_ID = '69a07f0d00c2d274880eff2e'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
interface Company {
  rank: number
  company_name: string
  website_url?: string
  sector: string
  arr: string
  growth_rate: string
  funding_raised: string
  fit_score: number
  employee_count: string
  employee_growth: string
  headquarters: string
  founded: string
  competitors: string[]
  recent_news: string[]
  one_pager: string
  outreach_note: string
  key_risks: string
  why_it_fits: string
  crm_status?: string
}

interface DigestData {
  digest_date: string
  status: string
  total_sourced: number
  total_analyzed: number
  top_companies: Company[]
  summary: string
  crm_excluded_count?: number
  crm_excluded_names?: string[]
}

interface EmailResponse {
  status: string
  recipient_email: string
  subject: string
  companies_included: number
  sent_at: string
  message: string
}

interface DigestArchiveEntry {
  id: string
  date: string
  companiesCount: number
  status: string
  data: DigestData
}

interface CriteriaSettings {
  sectors: string[]
  arrMin: number
  arrMax: number
  growthMin: number
  fundingCap: number
  geographies: string[]
  companyType: number
  outreachTone: string
}

// ---------------------------------------------------------------------------
// Sample Data
// ---------------------------------------------------------------------------
const SAMPLE_COMPANIES: Company[] = [
  {
    rank: 1,
    company_name: 'Learnly',
    website_url: 'https://www.learnly.ai',
    sector: 'EdTech',
    arr: '$18M',
    growth_rate: '42%',
    funding_raised: '$12M',
    fit_score: 94,
    employee_count: '210',
    employee_growth: '+28% YoY',
    headquarters: 'Boston, MA',
    founded: '2019',
    competitors: ['Coursera', 'Udemy', 'Skillshare'],
    recent_news: [
      'Closed Series B extension in Q4 2024',
      'Launched enterprise platform with 50+ Fortune 500 clients',
    ],
    one_pager:
      '## Learnly\n\n**Sector:** EdTech / Enterprise Learning\n\n**Overview:** Learnly is an AI-powered corporate learning platform that personalizes upskilling pathways for enterprise teams. Founded in 2019, the company has grown ARR from $4M to $18M in under three years.\n\n**Key Metrics:**\n- ARR: $18M (42% YoY growth)\n- Net Revenue Retention: 135%\n- Gross Margin: 78%\n- CAC Payback: 14 months\n\n**Why It Fits:** Strong product-market fit in enterprise learning, capital-efficient growth, and expanding TAM as companies increase L&D budgets.',
    outreach_note:
      'Hi [Founder],\n\nI lead growth equity sourcing at [Firm] and have been following Learnly since your Series A. Your trajectory from $4M to $18M ARR while maintaining 135% NRR is exceptional.\n\nWe typically invest $15-40M in companies at your stage. Would love to discuss how we might support your next phase of growth.\n\nBest,\nMatt',
    key_risks:
      'Enterprise sales cycle lengthening in current macro. Concentration risk with top 5 customers representing 35% of ARR.',
    why_it_fits:
      'High-growth EdTech with strong unit economics, expanding enterprise TAM, and capital-efficient profile ideal for growth equity.',
    crm_status: 'new',
  },
  {
    rank: 2,
    company_name: 'TalentForge',
    website_url: 'https://www.talentforge.io',
    sector: 'HR Tech',
    arr: '$14M',
    growth_rate: '38%',
    funding_raised: '$8M',
    fit_score: 91,
    employee_count: '165',
    employee_growth: '+22% YoY',
    headquarters: 'Austin, TX',
    founded: '2020',
    competitors: ['Greenhouse', 'Lever', 'Ashby'],
    recent_news: [
      'Expanded to UK and Germany in Q3 2024',
      'Named in G2 Top 50 HR Tech Products',
    ],
    one_pager:
      '## TalentForge\n\n**Sector:** HR Tech / Talent Acquisition\n\n**Overview:** AI-native ATS and talent intelligence platform built for mid-market companies. Differentiates through predictive hiring analytics and DEI-focused sourcing.\n\n**Key Metrics:**\n- ARR: $14M (38% YoY)\n- Customers: 420+\n- Gross Margin: 82%\n\n**Why It Fits:** Capital-efficient, product-led growth in a large addressable market with strong competitive moats.',
    outreach_note:
      'Hi [Founder],\n\nImpressed by TalentForge positioning in the mid-market ATS space. Your G2 recognition and European expansion signal strong momentum.\n\nWe focus on HR Tech companies at the $10-30M ARR stage. Would welcome a conversation about your growth plans.\n\nBest,\nMatt',
    key_risks:
      'Competitive market with well-funded incumbents. International expansion adds operational complexity.',
    why_it_fits:
      'Product-led HR Tech with strong margins, growing mid-market presence, and minimal funding relative to scale.',
    crm_status: 'new',
  },
  {
    rank: 3,
    company_name: 'WorkflowIQ',
    website_url: 'https://www.workflowiq.com',
    sector: 'Workforce/HCM',
    arr: '$22M',
    growth_rate: '35%',
    funding_raised: '$15M',
    fit_score: 88,
    employee_count: '280',
    employee_growth: '+18% YoY',
    headquarters: 'Denver, CO',
    founded: '2018',
    competitors: ['Workday', 'BambooHR', 'Rippling'],
    recent_news: [
      'Launched AI scheduling module',
      'Achieved SOC 2 Type II certification',
    ],
    one_pager:
      '## WorkflowIQ\n\n**Sector:** Workforce Management / HCM\n\n**Overview:** End-to-end workforce management platform for deskless workers. Covers scheduling, time tracking, compliance, and payroll integration.\n\n**Key Metrics:**\n- ARR: $22M (35% YoY)\n- 1,200+ employer clients\n- Gross Margin: 75%\n\n**Why It Fits:** Large TAM in deskless workforce management, strong retention metrics, and proven ability to scale.',
    outreach_note:
      'Hi [Founder],\n\nWorkflowIQ has built an impressive platform for deskless workforce management. The SOC 2 certification and AI scheduling module show strong product maturity.\n\nWould love to discuss a potential partnership as you scale to the next level.\n\nBest,\nMatt',
    key_risks:
      'Deskless worker segment is price-sensitive. Integration complexity with legacy payroll systems.',
    why_it_fits:
      'Strong market position in underserved deskless workforce segment with proven scale and healthy margins.',
    crm_status: 'new',
  },
  {
    rank: 4,
    company_name: 'SkillBridge',
    website_url: 'https://www.skillbridge.com',
    sector: 'EdTech',
    arr: '$9M',
    growth_rate: '55%',
    funding_raised: '$5M',
    fit_score: 86,
    employee_count: '95',
    employee_growth: '+40% YoY',
    headquarters: 'San Francisco, CA',
    founded: '2021',
    competitors: ['Guild Education', 'InStride', 'EdAssist'],
    recent_news: [
      'Partnership with 3 major university systems',
      'Revenue tripled since seed round',
    ],
    one_pager:
      '## SkillBridge\n\n**Sector:** EdTech / Employer-Sponsored Education\n\n**Overview:** Connects employers with university programs for employee upskilling. Revenue model combines SaaS fees and per-enrollment charges.\n\n**Key Metrics:**\n- ARR: $9M (55% YoY)\n- 85 employer clients\n- Gross Margin: 72%\n\n**Why It Fits:** Fastest-growing company in the cohort with minimal funding. Addresses growing employer demand for education benefits.',
    outreach_note:
      'Hi [Founder],\n\nSkillBridge is clearly riding a major wave in employer-sponsored education. Tripling revenue on just $5M raised is remarkable capital efficiency.\n\nWe invest in high-growth EdTech companies and would love to learn more about your roadmap.\n\nBest,\nMatt',
    key_risks:
      'Early stage with concentrated customer base. University partnerships take time to scale.',
    why_it_fits:
      'Exceptional growth rate with minimal capital deployed. Strong product-market fit in expanding employer education benefits market.',
    crm_status: 'new',
  },
  {
    rank: 5,
    company_name: 'ComplianceHub',
    website_url: 'https://www.compliancehub.io',
    sector: 'HR Tech',
    arr: '$11M',
    growth_rate: '32%',
    funding_raised: '$7M',
    fit_score: 83,
    employee_count: '130',
    employee_growth: '+15% YoY',
    headquarters: 'New York, NY',
    founded: '2019',
    competitors: ['NAVEX Global', 'SAI360', 'Ethico'],
    recent_news: [
      'Added AI-powered policy generation',
      'Won Best Compliance Solution at HR Tech Awards',
    ],
    one_pager:
      '## ComplianceHub\n\n**Sector:** HR Tech / Compliance Management\n\n**Overview:** Automates HR compliance workflows including policy management, training tracking, and regulatory updates for mid-market and enterprise companies.\n\n**Key Metrics:**\n- ARR: $11M (32% YoY)\n- 350+ customers\n- Gross Margin: 80%\n- NRR: 125%\n\n**Why It Fits:** Sticky compliance product with high switching costs and regulatory tailwinds.',
    outreach_note:
      'Hi [Founder],\n\nCompliance automation is a compelling category and ComplianceHub appears to be winning significant market share. Your award recognition validates the product.\n\nWe specialize in growth investments in HR Tech. Would welcome a discussion.\n\nBest,\nMatt',
    key_risks:
      'Regulatory changes could commoditize features. Limited international compliance coverage currently.',
    why_it_fits:
      'High-retention compliance SaaS with regulatory tailwinds and strong gross margins.',
    crm_status: 'new',
  },
]

const SAMPLE_DIGEST: DigestData = {
  digest_date: '2025-01-27',
  status: 'Ready for Review',
  total_sourced: 47,
  total_analyzed: 22,
  top_companies: SAMPLE_COMPANIES,
  summary:
    '## Weekly Sourcing Summary\n\nThis week\'s pipeline sourced **47 companies** across EdTech, HR Tech, and Workforce/HCM sectors. After applying financial and fit criteria, **22 companies** were analyzed in depth, yielding a **top 5 ranked list**.\n\n**Key Themes:**\n- EdTech continues to show strongest growth rates (avg 48%)\n- HR Tech companies demonstrate superior capital efficiency\n- Workforce/HCM segment has most mature businesses by ARR\n\n**Recommendation:** Prioritize outreach to Learnly and TalentForge this week based on fit score and timing.',
  crm_excluded_count: 8,
  crm_excluded_names: ['Acme Learning', 'TalentWorks Inc', 'SkillStack', 'PeopleOps Pro', 'EduVerse', 'HRPath', 'WorkforceAI', 'CompliTech'],
}

// ---------------------------------------------------------------------------
// ErrorBoundary
// ---------------------------------------------------------------------------
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2 font-serif">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ---------------------------------------------------------------------------
// Markdown Renderer
// ---------------------------------------------------------------------------
function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">
        {part}
      </strong>
    ) : (
      part
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return (
            <h4 key={i} className="font-semibold text-sm mt-3 mb-1 font-serif">
              {line.slice(4)}
            </h4>
          )
        if (line.startsWith('## '))
          return (
            <h3 key={i} className="font-semibold text-base mt-3 mb-1 font-serif">
              {line.slice(3)}
            </h3>
          )
        if (line.startsWith('# '))
          return (
            <h2 key={i} className="font-bold text-lg mt-4 mb-2 font-serif">
              {line.slice(2)}
            </h2>
          )
        if (line.startsWith('- ') || line.startsWith('* '))
          return (
            <li key={i} className="ml-4 list-disc text-sm leading-relaxed">
              {formatInline(line.slice(2))}
            </li>
          )
        if (/^\d+\.\s/.test(line))
          return (
            <li key={i} className="ml-4 list-decimal text-sm leading-relaxed">
              {formatInline(line.replace(/^\d+\.\s/, ''))}
            </li>
          )
        if (!line.trim()) return <div key={i} className="h-1" />
        return (
          <p key={i} className="text-sm leading-relaxed">
            {formatInline(line)}
          </p>
        )
      })}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Fit Score Badge
// ---------------------------------------------------------------------------
function FitScoreBadge({ score }: { score: number }) {
  const color =
    score >= 90
      ? 'bg-green-100 text-green-800 border-green-300'
      : score >= 80
        ? 'bg-amber-100 text-amber-800 border-amber-300'
        : score >= 70
          ? 'bg-orange-100 text-orange-800 border-orange-300'
          : 'bg-red-100 text-red-800 border-red-300'
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border ${color}`}>
      <FiTarget className="w-3 h-3" />
      {score}/100
    </span>
  )
}

// ---------------------------------------------------------------------------
// Sector Tag
// ---------------------------------------------------------------------------
function SectorTag({ sector }: { sector: string }) {
  const s = (sector ?? '').toLowerCase()
  const cls = s.includes('edtech')
    ? 'bg-blue-50 text-blue-700 border-blue-200'
    : s.includes('hr')
      ? 'bg-purple-50 text-purple-700 border-purple-200'
      : s.includes('workforce') || s.includes('hcm')
        ? 'bg-teal-50 text-teal-700 border-teal-200'
        : 'bg-secondary text-secondary-foreground border-border/30'
  return <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium border ${cls}`}>{sector}</span>
}

// ---------------------------------------------------------------------------
// Status Banner
// ---------------------------------------------------------------------------
function StatusBanner({ status }: { status: string }) {
  const lower = (status ?? '').toLowerCase()
  if (lower.includes('sent'))
    return (
      <div className="flex items-center gap-2 px-4 py-2.5 bg-green-50 border border-green-200 rounded-lg text-green-800 text-sm">
        <FiCheckCircle className="w-4 h-4" /> Digest sent successfully
      </div>
    )
  if (lower.includes('processing') || lower.includes('running'))
    return (
      <div className="flex items-center gap-2 px-4 py-2.5 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 text-sm">
        <FiRefreshCw className="w-4 h-4 animate-spin" /> Pipeline processing...
      </div>
    )
  if (lower.includes('ready'))
    return (
      <div className="flex items-center gap-2 px-4 py-2.5 bg-blue-50 border border-blue-200 rounded-lg text-blue-800 text-sm">
        <FiInfo className="w-4 h-4" /> Ready for review
      </div>
    )
  return (
    <div className="flex items-center gap-2 px-4 py-2.5 bg-secondary border border-border/30 rounded-lg text-secondary-foreground text-sm">
      <FiClock className="w-4 h-4" /> {status || 'Awaiting pipeline run'}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Skeleton Loader
// ---------------------------------------------------------------------------
function SkeletonCard() {
  return (
    <div className="bg-card border border-border/30 rounded-lg p-5 shadow-sm animate-pulse">
      <div className="flex items-start justify-between mb-3">
        <div>
          <div className="h-5 bg-muted rounded w-40 mb-2" />
          <div className="h-4 bg-muted rounded w-24" />
        </div>
        <div className="h-7 bg-muted rounded-full w-20" />
      </div>
      <div className="grid grid-cols-3 gap-3 mb-3">
        <div className="h-4 bg-muted rounded w-full" />
        <div className="h-4 bg-muted rounded w-full" />
        <div className="h-4 bg-muted rounded w-full" />
      </div>
      <div className="h-3 bg-muted rounded w-3/4" />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Company Card
// ---------------------------------------------------------------------------
function CompanyCard({
  company,
  expanded,
  onToggle,
  outreachEdits,
  onOutreachChange,
  readOnly,
}: {
  company: Company
  expanded: boolean
  onToggle: () => void
  outreachEdits: Record<string, string>
  onOutreachChange: (name: string, value: string) => void
  readOnly?: boolean
}) {
  const currentOutreach = outreachEdits[company?.company_name ?? ''] ?? company?.outreach_note ?? ''
  return (
    <div className="bg-card border border-border/30 rounded-lg shadow-sm hover:shadow-md transition-shadow duration-200 overflow-hidden">
      <button onClick={onToggle} className="w-full text-left p-5 focus:outline-none">
        <div className="flex items-start justify-between mb-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-semibold text-muted-foreground">#{company?.rank ?? 0}</span>
              <h3 className="text-base font-semibold font-serif truncate">{company?.company_name ?? 'Unknown'}</h3>
              {company?.website_url && (
                <a
                  href={company.website_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium text-primary hover:text-primary/80 hover:bg-primary/5 transition-colors flex-shrink-0"
                  title={company.website_url}
                >
                  <FiExternalLink className="w-3 h-3" />
                  <span className="hidden sm:inline">Website</span>
                </a>
              )}
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <SectorTag sector={company?.sector ?? ''} />
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <FiMapPin className="w-3 h-3" /> {company?.headquarters ?? 'N/A'}
              </span>
              <span className="text-xs text-muted-foreground">Est. {company?.founded ?? 'N/A'}</span>
            </div>
          </div>
          <div className="flex items-center gap-2 ml-3 flex-shrink-0">
            <FitScoreBadge score={company?.fit_score ?? 0} />
            {company?.crm_status === 'new' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                <FiCheckCircle className="w-3 h-3" /> Net New
              </span>
            )}
            {expanded ? <FiChevronUp className="w-4 h-4 text-muted-foreground" /> : <FiChevronDown className="w-4 h-4 text-muted-foreground" />}
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
          <div className="flex flex-col">
            <span className="text-xs text-muted-foreground uppercase tracking-wider">ARR</span>
            <span className="font-semibold flex items-center gap-1">
              <FiDollarSign className="w-3 h-3 text-primary" /> {company?.arr ?? 'N/A'}
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-xs text-muted-foreground uppercase tracking-wider">Growth</span>
            <span className="font-semibold flex items-center gap-1">
              <FiTrendingUp className="w-3 h-3 text-green-600" /> {company?.growth_rate ?? 'N/A'}
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-xs text-muted-foreground uppercase tracking-wider">Funding</span>
            <span className="font-semibold">{company?.funding_raised ?? 'N/A'}</span>
          </div>
          <div className="flex flex-col">
            <span className="text-xs text-muted-foreground uppercase tracking-wider">Employees</span>
            <span className="font-semibold flex items-center gap-1">
              <FiUsers className="w-3 h-3" /> {company?.employee_count ?? 'N/A'}
              <span className="text-xs text-green-600">{company?.employee_growth ?? ''}</span>
            </span>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span>
            <strong>Competitors:</strong>{' '}
            {Array.isArray(company?.competitors) ? company.competitors.slice(0, 3).join(', ') : 'N/A'}
          </span>
          {Array.isArray(company?.recent_news) && (company.recent_news.length ?? 0) > 0 && (
            <span className="truncate max-w-xs">
              <strong>News:</strong> {company.recent_news[0]}
            </span>
          )}
        </div>
      </button>

      {expanded && (
        <div className="border-t border-border/30 px-5 pb-5">
          {company?.website_url && (
            <div className="mt-4 mb-3 flex items-center gap-2 px-3 py-2 bg-background border border-border/20 rounded-lg">
              <FiExternalLink className="w-4 h-4 text-primary flex-shrink-0" />
              <a
                href={company.website_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-primary hover:underline truncate"
              >
                {company.website_url}
              </a>
            </div>
          )}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mt-4">
            <div>
              <h4 className="font-semibold text-sm mb-2 font-serif flex items-center gap-1.5">
                <FiBarChart2 className="w-4 h-4 text-primary" /> One-Pager
              </h4>
              <div className="bg-background border border-border/20 rounded-lg p-4 text-sm leading-relaxed max-h-72 overflow-y-auto">
                {renderMarkdown(company?.one_pager ?? '')}
              </div>
            </div>
            <div>
              <h4 className="font-semibold text-sm mb-2 font-serif flex items-center gap-1.5">
                <FiEdit3 className="w-4 h-4 text-primary" /> Outreach Note
              </h4>
              {readOnly ? (
                <div className="bg-background border border-border/20 rounded-lg p-4 text-sm leading-relaxed max-h-72 overflow-y-auto whitespace-pre-wrap">
                  {currentOutreach}
                </div>
              ) : (
                <textarea
                  className="w-full bg-background border border-border/30 rounded-lg p-4 text-sm leading-relaxed min-h-[180px] max-h-72 focus:outline-none focus:ring-2 focus:ring-primary/30 resize-y"
                  value={currentOutreach}
                  onChange={(e) => onOutreachChange(company?.company_name ?? '', e.target.value)}
                />
              )}
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
            <div className="bg-green-50 border border-green-200 rounded-lg p-3">
              <h5 className="text-xs font-semibold text-green-800 uppercase tracking-wider mb-1 flex items-center gap-1">
                <FiCheckCircle className="w-3 h-3" /> Why It Fits
              </h5>
              <p className="text-sm text-green-900 leading-relaxed">{company?.why_it_fits ?? ''}</p>
            </div>
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
              <h5 className="text-xs font-semibold text-amber-800 uppercase tracking-wider mb-1 flex items-center gap-1">
                <FiAlertTriangle className="w-3 h-3" /> Key Risks
              </h5>
              <p className="text-sm text-amber-900 leading-relaxed">{company?.key_risks ?? ''}</p>
            </div>
          </div>
          <div className="mt-4">
            <h5 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Recent News</h5>
            <div className="space-y-1">
              {Array.isArray(company?.recent_news) &&
                company.recent_news.map((news, idx) => (
                  <div key={idx} className="flex items-start gap-2 text-sm">
                    <FiZap className="w-3 h-3 mt-1 text-accent flex-shrink-0" />
                    <span>{news}</span>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Send Digest Dialog
// ---------------------------------------------------------------------------
function SendDigestPanel({
  visible,
  onClose,
  onSend,
  loading,
  emailResult,
  recipientEmail,
  setRecipientEmail,
}: {
  visible: boolean
  onClose: () => void
  onSend: () => void
  loading: boolean
  emailResult: EmailResponse | null
  recipientEmail: string
  setRecipientEmail: (v: string) => void
}) {
  if (!visible) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-card border border-border/30 rounded-xl shadow-xl p-6 max-w-md w-full mx-4">
        <h3 className="text-lg font-semibold font-serif mb-4">Approve & Send Digest</h3>
        {emailResult ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-green-700">
              <FiCheckCircle className="w-5 h-5" />
              <span className="font-medium">
                {(emailResult?.status ?? '').toLowerCase().includes('error') ? 'Send failed' : 'Email sent successfully'}
              </span>
            </div>
            <div className="text-sm space-y-1 text-muted-foreground">
              <p>To: {emailResult?.recipient_email ?? 'N/A'}</p>
              {emailResult?.subject && <p>Subject: {emailResult.subject}</p>}
              {(emailResult?.companies_included ?? 0) > 0 && (
                <p>Companies included: {emailResult.companies_included}</p>
              )}
              {emailResult?.sent_at && <p>Sent at: {emailResult.sent_at}</p>}
              {emailResult?.message && <p>{emailResult.message}</p>}
            </div>
            <button onClick={onClose} className="w-full mt-3 px-4 py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-medium">
              Close
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1.5">Recipient Email *</label>
              <div className="flex items-center gap-2 bg-background border border-border/30 rounded-lg px-3">
                <FiMail className="w-4 h-4 text-muted-foreground" />
                <input
                  type="email"
                  placeholder="matt@example.com"
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  className="flex-1 py-2.5 bg-transparent text-sm focus:outline-none"
                />
              </div>
            </div>
            <div className="flex gap-3">
              <button onClick={onClose} className="flex-1 px-4 py-2.5 bg-secondary text-secondary-foreground rounded-lg text-sm font-medium hover:bg-muted transition-colors" disabled={loading}>
                Cancel
              </button>
              <button
                onClick={onSend}
                disabled={loading || !recipientEmail.includes('@')}
                className="flex-1 px-4 py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <FiRefreshCw className="w-4 h-4 animate-spin" /> Sending...
                  </>
                ) : (
                  <>
                    <FiSend className="w-4 h-4" /> Send Digest
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Main Page
// ---------------------------------------------------------------------------
export default function Page() {
  // Navigation
  const [activeScreen, setActiveScreen] = useState<'dashboard' | 'archive' | 'settings'>('dashboard')
  const [sampleMode, setSampleMode] = useState(false)

  // Agent status
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  // Dashboard state
  const [digestData, setDigestData] = useState<DigestData | null>(null)
  const [pipelineLoading, setPipelineLoading] = useState(false)
  const [pipelineError, setPipelineError] = useState<string | null>(null)
  const [expandedCard, setExpandedCard] = useState<number | null>(null)
  const [outreachEdits, setOutreachEdits] = useState<Record<string, string>>({})

  // Email / send
  const [showSendPanel, setShowSendPanel] = useState(false)
  const [emailLoading, setEmailLoading] = useState(false)
  const [emailResult, setEmailResult] = useState<EmailResponse | null>(null)
  const [recipientEmail, setRecipientEmail] = useState('')

  // Digest archive
  const [archiveDigests, setArchiveDigests] = useState<DigestArchiveEntry[]>([])
  const [selectedArchive, setSelectedArchive] = useState<DigestArchiveEntry | null>(null)

  // Criteria settings
  const [criteria, setCriteria] = useState<CriteriaSettings>({
    sectors: ['EdTech', 'HR Tech', 'Workforce/HCM'],
    arrMin: 4,
    arrMax: 30,
    growthMin: 30,
    fundingCap: 50,
    geographies: ['US', 'Western EU'],
    companyType: 50,
    outreachTone: 'Professional and concise. Reference specific company metrics and recent achievements. Keep to 3-4 short paragraphs.',
  })
  const [criteriaSaved, setCriteriaSaved] = useState(false)

  // Scheduler state
  const [scheduleId, setScheduleId] = useState(INITIAL_SCHEDULE_ID)
  const [schedules, setSchedules] = useState<Schedule[]>([])
  const [scheduleLogs, setScheduleLogs] = useState<ExecutionLog[]>([])
  const [scheduleLoading, setScheduleLoading] = useState(false)
  const [scheduleError, setScheduleError] = useState<string | null>(null)
  const [scheduleRecipient, setScheduleRecipient] = useState('')
  const [scheduleRecipientSaved, setScheduleRecipientSaved] = useState(false)
  const [savingRecipient, setSavingRecipient] = useState(false)
  const [triggerLoading, setTriggerLoading] = useState(false)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)

  // CRM data management
  const [crmDragOver, setCrmDragOver] = useState(false)
  const [crmUploadStatus, setCrmUploadStatus] = useState<{type: 'loading' | 'success' | 'error', message: string} | null>(null)

  // Derived schedule
  const currentSchedule = useMemo(() => {
    return schedules.find((s) => s.id === scheduleId) ?? null
  }, [schedules, scheduleId])

  // Load settings from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem('dealflow-criteria')
      if (saved) {
        const parsed = JSON.parse(saved)
        setCriteria(parsed)
      }
      const savedEmail = localStorage.getItem('dealflow-schedule-recipient')
      if (savedEmail) {
        setScheduleRecipient(savedEmail)
        setScheduleRecipientSaved(true)
      }
    } catch {
      // ignore
    }
  }, [])

  // Load schedules + logs
  const loadSchedules = useCallback(async () => {
    setScheduleLoading(true)
    setScheduleError(null)
    try {
      const result = await listSchedules()
      if (result.success) {
        setSchedules(result.schedules)
        const found = Array.isArray(result.schedules)
          ? result.schedules.find((s) => s.id === scheduleId || s.agent_id === MANAGER_AGENT_ID)
          : null
        if (found && found.id !== scheduleId) {
          setScheduleId(found.id)
        }
      } else {
        setScheduleError(result.error ?? 'Failed to load schedules')
      }
    } catch {
      setScheduleError('Failed to load schedules')
    }
    setScheduleLoading(false)
  }, [scheduleId])

  const loadLogs = useCallback(async () => {
    if (!scheduleId) return
    try {
      const result = await getScheduleLogs(scheduleId, { limit: 10 })
      if (result.success) {
        setScheduleLogs(Array.isArray(result.executions) ? result.executions : [])
      }
    } catch {
      // silent
    }
  }, [scheduleId])

  useEffect(() => {
    loadSchedules()
    loadLogs()
  }, [loadSchedules, loadLogs])

  // Run pipeline
  const handleRunPipeline = useCallback(async () => {
    setPipelineLoading(true)
    setPipelineError(null)
    setActiveAgentId(MANAGER_AGENT_ID)
    try {
      const message = `Run the weekly growth equity sourcing pipeline with these criteria:
Sectors: ${criteria.sectors.join(', ')}
ARR Range: $${criteria.arrMin}M - $${criteria.arrMax}M
Growth Rate: ${criteria.growthMin}%+
Max Funding: $${criteria.fundingCap}M
Geography: ${criteria.geographies.join(', ')}
Company Type Preference: ${criteria.companyType <= 33 ? 'Tech-focused' : criteria.companyType >= 67 ? 'Services-focused' : 'Balanced'}
Outreach Tone: ${criteria.outreachTone}

IMPORTANT: Cross-reference all sourced companies against the Affinity CRM knowledge base. Exclude any company that Matt has already met with or has in his pipeline. Report how many companies were filtered out and list their names in crm_excluded_names.

Source companies, analyze them, generate one-pagers and outreach notes, and return the top 10 ranked by fit score.`

      const result = await callAIAgent(message, MANAGER_AGENT_ID)
      if (result.success) {
        const data = result?.response?.result as unknown as DigestData
        if (data) {
          setDigestData(data)
          const archiveDate = data?.digest_date ?? new Date().toISOString().split('T')[0]
          const companyList = Array.isArray(data?.top_companies) ? data.top_companies : []
          setArchiveDigests((prev) => [
            {
              id: `digest-${Date.now()}`,
              date: archiveDate,
              companiesCount: companyList.length,
              status: data?.status ?? 'Ready for Review',
              data,
            },
            ...prev,
          ])
        } else {
          setPipelineError('Received empty response from pipeline')
        }
      } else {
        setPipelineError(result?.error ?? 'Pipeline failed')
      }
    } catch (err) {
      setPipelineError(err instanceof Error ? err.message : 'Pipeline error')
    }
    setPipelineLoading(false)
    setActiveAgentId(null)
  }, [criteria])

  // Send email digest
  const handleSendDigest = useCallback(async () => {
    if (!recipientEmail.includes('@')) return
    setEmailLoading(true)
    setActiveAgentId(EMAIL_AGENT_ID)
    const source = sampleMode ? SAMPLE_DIGEST : digestData
    const companies = Array.isArray(source?.top_companies) ? source.top_companies : []
    const digestDate = source?.digest_date ?? new Date().toISOString().split('T')[0]

    const emailMessage = `Send the weekly DealFlow digest email with the following details:
Recipient Email: ${recipientEmail}
Subject: DealFlow Weekly Digest - ${digestDate} | Top Growth Equity Targets

Digest Content:
${companies
  .map(
    (c) => `
Company: ${c?.company_name ?? ''}
Sector: ${c?.sector ?? ''}
ARR: ${c?.arr ?? ''}
Growth: ${c?.growth_rate ?? ''}
Fit Score: ${c?.fit_score ?? 0}/100
One-Pager: ${c?.one_pager ?? ''}
Outreach Note: ${outreachEdits[c?.company_name ?? ''] ?? c?.outreach_note ?? ''}
`
  )
  .join('\n---\n')}

Format this as a clean, professional HTML email and send it via Gmail.`

    try {
      const result = await callAIAgent(emailMessage, EMAIL_AGENT_ID)
      if (result.success) {
        const data = result?.response?.result as unknown as EmailResponse
        setEmailResult(
          data ?? {
            status: 'sent',
            recipient_email: recipientEmail,
            subject: '',
            companies_included: companies.length,
            sent_at: '',
            message: 'Email sent',
          }
        )
      } else {
        setEmailResult({
          status: 'error',
          recipient_email: recipientEmail,
          subject: '',
          companies_included: 0,
          sent_at: '',
          message: result?.error ?? 'Failed to send email',
        })
      }
    } catch (err) {
      setEmailResult({
        status: 'error',
        recipient_email: recipientEmail,
        subject: '',
        companies_included: 0,
        sent_at: '',
        message: err instanceof Error ? err.message : 'Send error',
      })
    }
    setEmailLoading(false)
    setActiveAgentId(null)
  }, [recipientEmail, digestData, sampleMode, outreachEdits])

  // Schedule management
  const handleToggleSchedule = useCallback(async () => {
    if (!scheduleId) return
    if (!currentSchedule?.is_active && !scheduleRecipientSaved) {
      setScheduleError('Please save a recipient email before activating the schedule.')
      return
    }
    setScheduleLoading(true)
    setScheduleError(null)
    try {
      if (currentSchedule?.is_active) {
        await pauseSchedule(scheduleId)
      } else {
        await resumeSchedule(scheduleId)
      }
      await loadSchedules()
    } catch (err) {
      setScheduleError(err instanceof Error ? err.message : 'Toggle failed')
    }
    setScheduleLoading(false)
  }, [scheduleId, currentSchedule, scheduleRecipientSaved, loadSchedules])

  const handleTriggerNow = useCallback(async () => {
    if (!scheduleId) return
    setTriggerLoading(true)
    setScheduleError(null)
    try {
      const result = await triggerScheduleNow(scheduleId)
      if (result.success) {
        setStatusMessage('Pipeline triggered. Results will appear shortly.')
        setTimeout(() => setStatusMessage(null), 5000)
      } else {
        setScheduleError(result.error ?? 'Failed to trigger')
      }
    } catch (err) {
      setScheduleError(err instanceof Error ? err.message : 'Trigger failed')
    }
    setTriggerLoading(false)
    await loadLogs()
  }, [scheduleId, loadLogs])

  const handleSaveScheduleRecipient = useCallback(async () => {
    if (!scheduleRecipient.includes('@') || !scheduleId) return
    setSavingRecipient(true)
    setScheduleError(null)
    try {
      const baseMsg = `Run the weekly growth equity sourcing pipeline with criteria:
Sectors: ${criteria.sectors.join(', ')}
ARR Range: $${criteria.arrMin}M - $${criteria.arrMax}M
Growth Rate: ${criteria.growthMin}%+
Geography: ${criteria.geographies.join(', ')}

After generating the digest, send it to the following recipient.
Recipient email: ${scheduleRecipient}`

      const result = await updateScheduleMessage(scheduleId, baseMsg)
      if (result.success && result.newScheduleId) {
        setScheduleId(result.newScheduleId)
        setScheduleRecipientSaved(true)
        localStorage.setItem('dealflow-schedule-recipient', scheduleRecipient)
        await loadSchedules()
      } else {
        setScheduleError(result.error ?? 'Failed to update schedule')
      }
    } catch (err) {
      setScheduleError(err instanceof Error ? err.message : 'Save failed')
    }
    setSavingRecipient(false)
  }, [scheduleRecipient, scheduleId, criteria, loadSchedules])

  // Save criteria
  const handleSaveCriteria = useCallback(() => {
    localStorage.setItem('dealflow-criteria', JSON.stringify(criteria))
    setCriteriaSaved(true)
    setTimeout(() => setCriteriaSaved(false), 3000)
  }, [criteria])

  // CRM file upload handlers
  const handleCrmFileUpload = useCallback(async (file: File) => {
    setCrmUploadStatus({ type: 'loading', message: 'Uploading Affinity data...' })
    try {
      const uploadResult = await uploadFiles(file)
      if (uploadResult.success && uploadResult.asset_ids.length > 0) {
        setCrmUploadStatus({ type: 'success', message: `Successfully uploaded ${file.name}. CRM filter will be updated on next pipeline run.` })
      } else {
        setCrmUploadStatus({ type: 'error', message: uploadResult.error || 'Upload failed' })
      }
    } catch (err) {
      setCrmUploadStatus({ type: 'error', message: err instanceof Error ? err.message : 'Upload error' })
    }
  }, [])

  const handleCrmFileDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setCrmDragOver(false)
    const file = e.dataTransfer.files[0]
    if (file && (file.name.endsWith('.xlsx') || file.name.endsWith('.csv') || file.name.endsWith('.xls'))) {
      handleCrmFileUpload(file)
    } else {
      setCrmUploadStatus({ type: 'error', message: 'Please upload an .xlsx, .csv, or .xls file' })
    }
  }, [handleCrmFileUpload])

  const handleCrmFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      handleCrmFileUpload(file)
    }
  }, [handleCrmFileUpload])

  // Toggle sector
  const toggleSector = (sector: string) => {
    setCriteria((prev) => ({
      ...prev,
      sectors: prev.sectors.includes(sector)
        ? prev.sectors.filter((s) => s !== sector)
        : [...prev.sectors, sector],
    }))
  }

  // Toggle geography
  const toggleGeo = (geo: string) => {
    setCriteria((prev) => ({
      ...prev,
      geographies: prev.geographies.includes(geo)
        ? prev.geographies.filter((g) => g !== geo)
        : [...prev.geographies, geo],
    }))
  }

  // Resolve display data
  const displayData = sampleMode ? SAMPLE_DIGEST : digestData
  const displayCompanies = Array.isArray(displayData?.top_companies) ? displayData.top_companies : []

  // Sidebar nav items
  const navItems = [
    { id: 'dashboard' as const, label: 'Review Dashboard', icon: FiBarChart2 },
    { id: 'archive' as const, label: 'Digest Archive', icon: FiArchive },
    { id: 'settings' as const, label: 'Criteria & Schedule', icon: FiSettings },
  ]

  const agents = [
    { id: MANAGER_AGENT_ID, name: 'Sourcing Pipeline Manager', purpose: 'Coordinates full sourcing pipeline' },
    { id: EMAIL_AGENT_ID, name: 'Email Delivery Agent', purpose: 'Sends digest via Gmail' },
  ]

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground flex">
        {/* Sidebar */}
        <aside className="w-64 flex-shrink-0 bg-card border-r border-border/30 flex flex-col min-h-screen sticky top-0 h-screen">
          <div className="p-5 border-b border-border/20">
            <h1 className="text-xl font-bold font-serif tracking-tight text-foreground">DealFlow</h1>
            <p className="text-xs text-muted-foreground mt-0.5" style={{ letterSpacing: '0.04em' }}>Growth Equity Sourcing</p>
          </div>

          <nav className="flex-1 p-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon
              const isActive = activeScreen === item.id
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveScreen(item.id)
                    setSelectedArchive(null)
                    setExpandedCard(null)
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${isActive ? 'bg-primary text-primary-foreground shadow-sm' : 'text-foreground hover:bg-secondary'}`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              )
            })}
          </nav>

          {/* Sample data toggle */}
          <div className="p-4 border-t border-border/20">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Sample Data</span>
              <button
                onClick={() => setSampleMode(!sampleMode)}
                className={`relative w-10 h-5 rounded-full transition-colors ${sampleMode ? 'bg-primary' : 'bg-muted'}`}
                aria-label="Toggle sample data"
              >
                <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${sampleMode ? 'translate-x-5' : ''}`} />
              </button>
            </div>
          </div>

          {/* Agent info */}
          <div className="p-4 border-t border-border/20">
            <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Agents</h4>
            <div className="space-y-2">
              {agents.map((agent) => (
                <div key={agent.id} className="flex items-start gap-2">
                  <div className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${activeAgentId === agent.id ? 'bg-green-500 animate-pulse' : 'bg-muted-foreground/30'}`} />
                  <div className="min-w-0">
                    <p className="text-xs font-medium truncate">{agent.name}</p>
                    <p className="text-xs text-muted-foreground truncate">{agent.purpose}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </aside>

        {/* Main content */}
        <main className="flex-1 min-h-screen overflow-y-auto">
          {/* ============================================================= */}
          {/* SCREEN 1: Review Dashboard */}
          {/* ============================================================= */}
          {activeScreen === 'dashboard' && (
            <div className="max-w-4xl mx-auto px-6 py-8">
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-6">
                <div>
                  <h2 className="text-2xl font-bold font-serif tracking-tight" style={{ lineHeight: '1.3' }}>
                    {displayData?.digest_date
                      ? `Digest: ${displayData.digest_date}`
                      : 'Weekly Sourcing Digest'}
                  </h2>
                  <p className="text-sm text-muted-foreground mt-1" style={{ lineHeight: '1.65' }}>
                    {displayData
                      ? `${displayData?.total_sourced ?? 0} sourced / ${displayData?.total_analyzed ?? 0} analyzed / ${displayCompanies.length} ranked${(displayData?.crm_excluded_count ?? 0) > 0 ? ` / ${displayData.crm_excluded_count} CRM filtered` : ''}`
                      : 'Run the pipeline to generate this week\'s deal flow'}
                  </p>
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  <button
                    onClick={handleRunPipeline}
                    disabled={pipelineLoading}
                    className="flex items-center gap-2 px-4 py-2.5 bg-secondary text-secondary-foreground rounded-lg text-sm font-medium hover:bg-muted transition-colors disabled:opacity-50"
                  >
                    {pipelineLoading ? (
                      <FiRefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <FiPlay className="w-4 h-4" />
                    )}
                    {pipelineLoading ? 'Running...' : 'Run Pipeline'}
                  </button>
                  <button
                    onClick={() => {
                      setShowSendPanel(true)
                      setEmailResult(null)
                    }}
                    disabled={displayCompanies.length === 0}
                    className="flex items-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
                  >
                    <FiSend className="w-4 h-4" />
                    Approve & Send
                  </button>
                </div>
              </div>

              {/* Status banner */}
              <div className="mb-6">
                <StatusBanner status={displayData?.status ?? (pipelineLoading ? 'Processing' : '')} />
              </div>

              {/* CRM Deduplication Stats */}
              {(displayData?.crm_excluded_count ?? 0) > 0 && (
                <div className="mb-6 bg-card border border-border/30 rounded-lg p-5 shadow-sm">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-semibold text-sm font-serif flex items-center gap-1.5">
                      <FiFilter className="w-4 h-4 text-primary" /> Affinity CRM Filter
                    </h3>
                    <span className="text-xs text-muted-foreground">
                      {displayData?.crm_excluded_count} companies excluded
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground mb-3" style={{ lineHeight: '1.65' }}>
                    The following companies were filtered out because they already exist in your Affinity CRM:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {Array.isArray(displayData?.crm_excluded_names) && displayData.crm_excluded_names.map((name, idx) => (
                      <span key={idx} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200">
                        <FiXCircle className="w-3 h-3" /> {name}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Error */}
              {pipelineError && (
                <div className="mb-6 flex items-center gap-2 px-4 py-2.5 bg-red-50 border border-red-200 rounded-lg text-red-800 text-sm">
                  <FiXCircle className="w-4 h-4 flex-shrink-0" /> {pipelineError}
                </div>
              )}

              {/* Summary */}
              {displayData?.summary && (
                <div className="mb-6 bg-card border border-border/30 rounded-lg p-5 shadow-sm">
                  <h3 className="font-semibold text-sm font-serif mb-3 flex items-center gap-1.5">
                    <FiGrid className="w-4 h-4 text-primary" /> Pipeline Summary
                  </h3>
                  {renderMarkdown(displayData.summary)}
                </div>
              )}

              {/* Skeleton loaders */}
              {pipelineLoading && displayCompanies.length === 0 && (
                <div className="space-y-4">
                  <SkeletonCard />
                  <SkeletonCard />
                  <SkeletonCard />
                  <SkeletonCard />
                </div>
              )}

              {/* Company cards */}
              {displayCompanies.length > 0 && (
                <div className="space-y-4">
                  {displayCompanies.map((company, idx) => (
                    <CompanyCard
                      key={`${company?.company_name ?? 'c'}-${idx}`}
                      company={company}
                      expanded={expandedCard === idx}
                      onToggle={() => setExpandedCard(expandedCard === idx ? null : idx)}
                      outreachEdits={outreachEdits}
                      onOutreachChange={(name, value) =>
                        setOutreachEdits((prev) => ({ ...prev, [name]: value }))
                      }
                    />
                  ))}
                </div>
              )}

              {/* Empty state */}
              {!pipelineLoading && displayCompanies.length === 0 && !displayData && (
                <div className="text-center py-20">
                  <FiBarChart2 className="w-12 h-12 mx-auto text-muted-foreground/40 mb-4" />
                  <h3 className="text-lg font-semibold font-serif mb-2">No digest data yet</h3>
                  <p className="text-sm text-muted-foreground mb-6 max-w-md mx-auto" style={{ lineHeight: '1.65' }}>
                    Click &quot;Run Pipeline&quot; to source and analyze growth equity targets, or enable Sample Data to preview the interface.
                  </p>
                  <button
                    onClick={handleRunPipeline}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 transition-opacity"
                  >
                    <FiPlay className="w-4 h-4" /> Run Pipeline Now
                  </button>
                </div>
              )}

              {/* Send digest dialog */}
              <SendDigestPanel
                visible={showSendPanel}
                onClose={() => setShowSendPanel(false)}
                onSend={handleSendDigest}
                loading={emailLoading}
                emailResult={emailResult}
                recipientEmail={recipientEmail}
                setRecipientEmail={setRecipientEmail}
              />
            </div>
          )}

          {/* ============================================================= */}
          {/* SCREEN 2: Digest Archive */}
          {/* ============================================================= */}
          {activeScreen === 'archive' && (
            <div className="max-w-4xl mx-auto px-6 py-8">
              <h2 className="text-2xl font-bold font-serif tracking-tight mb-6">Digest Archive</h2>

              {selectedArchive ? (
                <div>
                  <button
                    onClick={() => {
                      setSelectedArchive(null)
                      setExpandedCard(null)
                    }}
                    className="flex items-center gap-1.5 text-sm text-primary hover:underline mb-4"
                  >
                    <FiChevronUp className="w-4 h-4" style={{ transform: 'rotate(-90deg)' }} /> Back to list
                  </button>
                  <div className="bg-card border border-border/30 rounded-lg p-5 shadow-sm mb-4">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="font-semibold font-serif">Digest: {selectedArchive.date}</h3>
                      <span className="text-xs text-muted-foreground">
                        {selectedArchive.companiesCount} companies | {selectedArchive.status}
                      </span>
                    </div>
                    {selectedArchive.data?.summary && renderMarkdown(selectedArchive.data.summary)}
                  </div>
                  <div className="space-y-4">
                    {Array.isArray(selectedArchive.data?.top_companies) &&
                      selectedArchive.data.top_companies.map((company, idx) => (
                        <CompanyCard
                          key={`${company?.company_name ?? 'a'}-arch-${idx}`}
                          company={company}
                          expanded={expandedCard === idx}
                          onToggle={() => setExpandedCard(expandedCard === idx ? null : idx)}
                          outreachEdits={{}}
                          onOutreachChange={() => {}}
                          readOnly
                        />
                      ))}
                  </div>
                </div>
              ) : (
                <div>
                  {archiveDigests.length === 0 && !sampleMode && (
                    <div className="text-center py-20">
                      <FiArchive className="w-12 h-12 mx-auto text-muted-foreground/40 mb-4" />
                      <h3 className="text-lg font-semibold font-serif mb-2">No archived digests</h3>
                      <p className="text-sm text-muted-foreground" style={{ lineHeight: '1.65' }}>
                        Run the pipeline from the dashboard to generate your first digest. It will appear here automatically.
                      </p>
                    </div>
                  )}

                  {(sampleMode && archiveDigests.length === 0
                    ? [
                        {
                          id: 'sample-1',
                          date: '2025-01-27',
                          companiesCount: 5,
                          status: 'Sent',
                          data: SAMPLE_DIGEST,
                        },
                        {
                          id: 'sample-2',
                          date: '2025-01-20',
                          companiesCount: 10,
                          status: 'Reviewed',
                          data: { ...SAMPLE_DIGEST, digest_date: '2025-01-20' },
                        },
                        {
                          id: 'sample-3',
                          date: '2025-01-13',
                          companiesCount: 8,
                          status: 'Sent',
                          data: { ...SAMPLE_DIGEST, digest_date: '2025-01-13' },
                        },
                      ]
                    : archiveDigests
                  ).map((entry) => (
                    <button
                      key={entry.id}
                      onClick={() => {
                        setSelectedArchive(entry)
                        setExpandedCard(null)
                      }}
                      className="w-full flex items-center justify-between bg-card border border-border/30 rounded-lg p-4 mb-3 shadow-sm hover:shadow-md transition-shadow text-left"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center flex-shrink-0">
                          <FiCalendar className="w-5 h-5 text-primary" />
                        </div>
                        <div>
                          <p className="font-semibold text-sm font-serif">{entry.date}</p>
                          <p className="text-xs text-muted-foreground">{entry.companiesCount} companies</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span
                          className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${(entry.status ?? '').toLowerCase().includes('sent') ? 'bg-green-100 text-green-700' : (entry.status ?? '').toLowerCase().includes('review') ? 'bg-blue-100 text-blue-700' : 'bg-secondary text-secondary-foreground'}`}
                        >
                          {entry.status}
                        </span>
                        <FiChevronDown className="w-4 h-4 text-muted-foreground" style={{ transform: 'rotate(-90deg)' }} />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ============================================================= */}
          {/* SCREEN 3: Criteria & Schedule Settings */}
          {/* ============================================================= */}
          {activeScreen === 'settings' && (
            <div className="max-w-5xl mx-auto px-6 py-8">
              <h2 className="text-2xl font-bold font-serif tracking-tight mb-6">
                Sourcing Criteria & Schedule
              </h2>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Left column: Criteria */}
                <div className="space-y-5">
                  {/* Sector Selection */}
                  <div className="bg-card border border-border/30 rounded-lg p-5 shadow-sm">
                    <h3 className="font-semibold text-sm font-serif mb-3 flex items-center gap-1.5">
                      <FiGrid className="w-4 h-4 text-primary" /> Sector Selection
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {['EdTech', 'HR Tech', 'Workforce/HCM', 'FinTech', 'HealthTech', 'DevTools'].map(
                        (sector) => {
                          const selected = criteria.sectors.includes(sector)
                          return (
                            <button
                              key={sector}
                              onClick={() => toggleSector(sector)}
                              className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${selected ? 'bg-primary text-primary-foreground border-primary' : 'bg-secondary text-secondary-foreground border-border/30 hover:bg-muted'}`}
                            >
                              {selected && <FiCheck className="w-3 h-3 inline mr-1" />}
                              {sector}
                            </button>
                          )
                        }
                      )}
                    </div>
                  </div>

                  {/* Financial Criteria */}
                  <div className="bg-card border border-border/30 rounded-lg p-5 shadow-sm">
                    <h3 className="font-semibold text-sm font-serif mb-3 flex items-center gap-1.5">
                      <FiDollarSign className="w-4 h-4 text-primary" /> Financial Criteria
                    </h3>
                    <div className="space-y-4">
                      <div>
                        <label className="block text-xs font-medium text-muted-foreground mb-1.5">
                          ARR Range: ${criteria.arrMin}M - ${criteria.arrMax}M
                        </label>
                        <div className="flex items-center gap-3">
                          <span className="text-xs text-muted-foreground w-8">${criteria.arrMin}M</span>
                          <input
                            type="range"
                            min="1"
                            max="50"
                            value={criteria.arrMin}
                            onChange={(e) =>
                              setCriteria((prev) => ({
                                ...prev,
                                arrMin: Math.min(Number(e.target.value), prev.arrMax - 1),
                              }))
                            }
                            className="flex-1 accent-primary"
                          />
                          <input
                            type="range"
                            min="1"
                            max="100"
                            value={criteria.arrMax}
                            onChange={(e) =>
                              setCriteria((prev) => ({
                                ...prev,
                                arrMax: Math.max(Number(e.target.value), prev.arrMin + 1),
                              }))
                            }
                            className="flex-1 accent-primary"
                          />
                          <span className="text-xs text-muted-foreground w-10">${criteria.arrMax}M</span>
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-muted-foreground mb-1.5">
                          Minimum Growth Rate: {criteria.growthMin}%+
                        </label>
                        <input
                          type="range"
                          min="10"
                          max="100"
                          value={criteria.growthMin}
                          onChange={(e) =>
                            setCriteria((prev) => ({
                              ...prev,
                              growthMin: Number(e.target.value),
                            }))
                          }
                          className="w-full accent-primary"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-muted-foreground mb-1.5">
                          Max Funding Cap ($M)
                        </label>
                        <input
                          type="number"
                          value={criteria.fundingCap}
                          onChange={(e) =>
                            setCriteria((prev) => ({
                              ...prev,
                              fundingCap: Number(e.target.value),
                            }))
                          }
                          className="w-full px-3 py-2 bg-background border border-border/30 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Geography */}
                  <div className="bg-card border border-border/30 rounded-lg p-5 shadow-sm">
                    <h3 className="font-semibold text-sm font-serif mb-3 flex items-center gap-1.5">
                      <FiMapPin className="w-4 h-4 text-primary" /> Geography
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {['US', 'Western EU', 'UK', 'Canada', 'APAC'].map((geo) => {
                        const selected = criteria.geographies.includes(geo)
                        return (
                          <button
                            key={geo}
                            onClick={() => toggleGeo(geo)}
                            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${selected ? 'bg-primary text-primary-foreground border-primary' : 'bg-secondary text-secondary-foreground border-border/30 hover:bg-muted'}`}
                          >
                            {selected && <FiCheck className="w-3 h-3 inline mr-1" />}
                            {geo}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  {/* Company Type */}
                  <div className="bg-card border border-border/30 rounded-lg p-5 shadow-sm">
                    <h3 className="font-semibold text-sm font-serif mb-3 flex items-center gap-1.5">
                      <FiActivity className="w-4 h-4 text-primary" /> Company Type Preference
                    </h3>
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-medium text-muted-foreground w-10">Tech</span>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={criteria.companyType}
                        onChange={(e) =>
                          setCriteria((prev) => ({
                            ...prev,
                            companyType: Number(e.target.value),
                          }))
                        }
                        className="flex-1 accent-primary"
                      />
                      <span className="text-xs font-medium text-muted-foreground w-16 text-right">Services</span>
                    </div>
                    <p className="text-center text-xs text-muted-foreground mt-1.5">
                      {criteria.companyType <= 33
                        ? 'Tech-focused'
                        : criteria.companyType >= 67
                          ? 'Services-focused'
                          : 'Balanced'}
                    </p>
                  </div>

                  {/* Outreach Tone */}
                  <div className="bg-card border border-border/30 rounded-lg p-5 shadow-sm">
                    <h3 className="font-semibold text-sm font-serif mb-3 flex items-center gap-1.5">
                      <FiEdit3 className="w-4 h-4 text-primary" /> Outreach Tone Guidance
                    </h3>
                    <textarea
                      value={criteria.outreachTone}
                      onChange={(e) =>
                        setCriteria((prev) => ({ ...prev, outreachTone: e.target.value }))
                      }
                      rows={4}
                      className="w-full px-3 py-2 bg-background border border-border/30 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 resize-y"
                      style={{ lineHeight: '1.65' }}
                    />
                  </div>

                  {/* Save Criteria */}
                  <button
                    onClick={handleSaveCriteria}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 transition-opacity"
                  >
                    {criteriaSaved ? (
                      <>
                        <FiCheck className="w-4 h-4" /> Criteria Saved
                      </>
                    ) : (
                      <>
                        <FiStar className="w-4 h-4" /> Save Criteria
                      </>
                    )}
                  </button>
                </div>

                {/* Right column: Schedule Management */}
                <div className="space-y-5">
                  {/* Affinity CRM Data */}
                  <div className="bg-card border border-border/30 rounded-lg p-5 shadow-sm">
                    <h3 className="font-semibold text-sm font-serif mb-3 flex items-center gap-1.5">
                      <FiDatabase className="w-4 h-4 text-primary" /> Affinity CRM Data
                    </h3>
                    <p className="text-sm text-muted-foreground mb-3" style={{ lineHeight: '1.65' }}>
                      Your Affinity deals export is used to exclude companies you have already met with from the sourcing pipeline. Upload an updated export to keep the filter current.
                    </p>
                    <div className="bg-background border border-border/20 rounded-lg p-4 mb-3">
                      <div className="flex items-center gap-2 mb-2">
                        <FiCheckCircle className="w-4 h-4 text-green-600" />
                        <span className="text-sm font-medium">Knowledge Base Connected</span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        RAG ID: {RAG_ID.slice(0, 8)}...{RAG_ID.slice(-4)}
                      </p>
                    </div>
                    <div className="space-y-3">
                      <div
                        className={`border-2 border-dashed rounded-lg p-6 text-center transition-colors ${crmDragOver ? 'border-primary bg-primary/5' : 'border-border/40 hover:border-primary/50'}`}
                        onDragOver={(e) => { e.preventDefault(); setCrmDragOver(true) }}
                        onDragLeave={() => setCrmDragOver(false)}
                        onDrop={handleCrmFileDrop}
                      >
                        <FiUpload className="w-8 h-8 mx-auto text-muted-foreground/50 mb-2" />
                        <p className="text-sm text-muted-foreground mb-2">
                          Drag and drop your updated Affinity export (.xlsx, .csv)
                        </p>
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-secondary text-secondary-foreground rounded-lg text-xs font-medium cursor-pointer hover:bg-muted transition-colors">
                          <FiUpload className="w-3 h-3" /> Browse Files
                          <input
                            type="file"
                            accept=".xlsx,.csv,.xls"
                            className="hidden"
                            onChange={handleCrmFileSelect}
                          />
                        </label>
                      </div>
                      {crmUploadStatus && (
                        <div className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs ${crmUploadStatus.type === 'success' ? 'bg-green-50 border border-green-200 text-green-800' : crmUploadStatus.type === 'error' ? 'bg-red-50 border border-red-200 text-red-800' : 'bg-blue-50 border border-blue-200 text-blue-800'}`}>
                          {crmUploadStatus.type === 'loading' && <FiRefreshCw className="w-3 h-3 animate-spin" />}
                          {crmUploadStatus.type === 'success' && <FiCheckCircle className="w-3 h-3" />}
                          {crmUploadStatus.type === 'error' && <FiXCircle className="w-3 h-3" />}
                          {crmUploadStatus.message}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Schedule Status Card */}
                  <div className="bg-card border border-border/30 rounded-lg p-5 shadow-sm">
                    <h3 className="font-semibold text-sm font-serif mb-4 flex items-center gap-1.5">
                      <FiClock className="w-4 h-4 text-primary" /> Schedule Management
                    </h3>

                    {scheduleError && (
                      <div className="mb-4 flex items-start gap-2 px-3 py-2 bg-red-50 border border-red-200 rounded-lg text-red-800 text-xs">
                        <FiXCircle className="w-3 h-3 flex-shrink-0 mt-0.5" /> <span>{scheduleError}</span>
                      </div>
                    )}

                    {statusMessage && (
                      <div className="mb-4 flex items-center gap-2 px-3 py-2 bg-green-50 border border-green-200 rounded-lg text-green-800 text-xs">
                        <FiCheckCircle className="w-3 h-3 flex-shrink-0" /> {statusMessage}
                      </div>
                    )}

                    {/* Schedule status + toggle */}
                    <div className="flex items-center justify-between mb-4 pb-4 border-b border-border/20">
                      <div>
                        <p className="text-sm font-medium">Pipeline Schedule</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {currentSchedule?.cron_expression
                            ? cronToHuman(currentSchedule.cron_expression)
                            : 'Every Monday at 7:00'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`text-xs font-medium ${currentSchedule?.is_active ? 'text-green-700' : 'text-muted-foreground'}`}>
                          {currentSchedule?.is_active ? 'Active' : 'Paused'}
                        </span>
                        <button
                          onClick={handleToggleSchedule}
                          disabled={scheduleLoading}
                          className={`relative w-11 h-6 rounded-full transition-colors disabled:opacity-50 ${currentSchedule?.is_active ? 'bg-green-500' : 'bg-muted'}`}
                          aria-label={currentSchedule?.is_active ? 'Pause schedule' : 'Activate schedule'}
                        >
                          <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${currentSchedule?.is_active ? 'translate-x-5' : ''}`} />
                        </button>
                      </div>
                    </div>

                    {/* Recipient email for schedule */}
                    <div className="mb-4 pb-4 border-b border-border/20">
                      <label className="block text-xs font-medium text-muted-foreground mb-1.5">
                        Digest Recipient Email *
                      </label>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 flex items-center gap-2 bg-background border border-border/30 rounded-lg px-3">
                          <FiMail className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                          <input
                            type="email"
                            placeholder="matt@firm.com"
                            value={scheduleRecipient}
                            onChange={(e) => {
                              setScheduleRecipient(e.target.value)
                              setScheduleRecipientSaved(false)
                            }}
                            className="flex-1 py-2 bg-transparent text-sm focus:outline-none min-w-0"
                          />
                        </div>
                        <button
                          onClick={handleSaveScheduleRecipient}
                          disabled={savingRecipient || !scheduleRecipient.includes('@')}
                          className="px-3 py-2 bg-primary text-primary-foreground rounded-lg text-xs font-medium hover:opacity-90 disabled:opacity-50 flex items-center gap-1 flex-shrink-0"
                        >
                          {savingRecipient ? (
                            <FiRefreshCw className="w-3 h-3 animate-spin" />
                          ) : scheduleRecipientSaved ? (
                            <FiCheck className="w-3 h-3" />
                          ) : (
                            <FiStar className="w-3 h-3" />
                          )}
                          {savingRecipient ? 'Saving' : scheduleRecipientSaved ? 'Saved' : 'Save'}
                        </button>
                      </div>
                      {!scheduleRecipientSaved && (
                        <p className="text-xs text-amber-600 mt-1.5 flex items-center gap-1">
                          <FiAlertTriangle className="w-3 h-3 flex-shrink-0" />
                          Save a recipient email before activating the schedule
                        </p>
                      )}
                    </div>

                    {/* Schedule details */}
                    <div className="space-y-2.5 mb-4 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground text-xs">Timezone</span>
                        <span className="font-medium text-xs">{currentSchedule?.timezone ?? 'America/New_York'}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground text-xs">Next Run</span>
                        <span className="font-medium text-xs">
                          {currentSchedule?.next_run_time
                            ? new Date(currentSchedule.next_run_time).toLocaleString()
                            : currentSchedule?.is_active
                              ? 'Calculating...'
                              : 'Schedule paused'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground text-xs">Last Run</span>
                        <span className="font-medium text-xs">
                          {currentSchedule?.last_run_at
                            ? new Date(currentSchedule.last_run_at).toLocaleString()
                            : 'Never'}
                        </span>
                      </div>
                    </div>

                    {/* Manual trigger */}
                    <button
                      onClick={handleTriggerNow}
                      disabled={triggerLoading}
                      className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-secondary text-secondary-foreground rounded-lg text-sm font-medium hover:bg-muted transition-colors disabled:opacity-50"
                    >
                      {triggerLoading ? (
                        <FiRefreshCw className="w-4 h-4 animate-spin" />
                      ) : (
                        <FiZap className="w-4 h-4" />
                      )}
                      {triggerLoading ? 'Triggering...' : 'Trigger Pipeline Now'}
                    </button>
                  </div>

                  {/* Execution logs */}
                  <div className="bg-card border border-border/30 rounded-lg p-5 shadow-sm">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="font-semibold text-sm font-serif flex items-center gap-1.5">
                        <FiActivity className="w-4 h-4 text-primary" /> Recent Runs
                      </h3>
                      <button
                        onClick={loadLogs}
                        className="text-xs text-primary hover:underline flex items-center gap-1"
                      >
                        <FiRefreshCw className="w-3 h-3" /> Refresh
                      </button>
                    </div>

                    {scheduleLogs.length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-6" style={{ lineHeight: '1.65' }}>
                        No execution history yet. Run the pipeline or wait for the next scheduled run.
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-64 overflow-y-auto">
                        {scheduleLogs.map((log) => (
                          <div
                            key={log.id}
                            className="flex items-center justify-between py-2 px-3 bg-background rounded-lg text-sm"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              {log.success ? (
                                <FiCheckCircle className="w-4 h-4 text-green-600 flex-shrink-0" />
                              ) : (
                                <FiXCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
                              )}
                              <span className="text-xs text-muted-foreground truncate">
                                {log?.executed_at
                                  ? new Date(log.executed_at).toLocaleString()
                                  : 'Unknown'}
                              </span>
                            </div>
                            <span
                              className={`text-xs font-medium flex-shrink-0 ${log.success ? 'text-green-700' : 'text-red-600'}`}
                            >
                              {log.success ? 'Success' : 'Failed'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </ErrorBoundary>
  )
}
