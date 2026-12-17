# Design Plan: SUPA Campus Landing Page

## Subject Matter
SaaS School Management System - a platform for schools to manage administration, academics, fees, attendance, and communications. Target audience: school owners, administrators, and decision-makers.

## Design Principles

### 1. Avoid Generic Defaults
- NOT the warm cream background (#F4F1EA) with serif display + terracotta accent
- NOT near-black with acid-green accent  
- NOT broadsheet-style with hairline rules
- NOT SaaS-card kit with identical rounded cards + soft grey shadow
- NOT template chrome (ALL-CAPS eyebrow, middle-dot separators)

### 2. Distinctive Visual Identity
Make deliberate, opinionated choices specific to this brief:
- **Color palette**: School-related colors that evoke education/trust, not generic tech blues
- **Typography**: One deliberate typeface family with clear hierarchy
- **Layout**: Purposeful structure, not template chrome
- **One memorable element**: The hero should have one bold visual statement

### 3. Design Plan Tokens

#### Color Palette (4-6 named hex values)
- **Primary Deep**: `#1B2A4A` - Deep midnight blue for trust and authority
- **Accent Gold**: `#C9A63A` - Gold accent for prestige/education
- **Secondary Teal**: `#2E8B57` - Teal for growth and learning
- **Surface Light**: `#F8FAFC` - Clean canvas background
- **Muted Gray**: `#6B7A8C` - For secondary text
- **White**: `#FFFFFF` - For cards and modals

#### Typography
- **Display Font**: "Outfit" - modern, clean, highly readable at large sizes
- **Type Scale**: Following ETS principles with intentional weights
  - H1: Outfit 4rem, weight 900, letter-spacing -0.02em
  - H2: Outfit 3rem, weight 700
  - Body: Outfit 1rem, weight 400, line-height 1.6
  - Caption: Outfit 0.875rem, weight 500, color: var(--muted-gray)

#### Layout Concept
- **Hero Section**: Left image/visual right with CTA columns - NOT the generic split layout
- **Feature Cards**: NOT identical rounded cards with soft shadows - vary hierarchy
- **Pricing Section**: Bold billing toggle with genuine monthly/yearly distinction
- **School Directory**: Search-focused, not just list view

#### Principles
- **One memorable element**: The hero image/animation that immediately communicates "school management"
- **Restraint**: Boldness in one place, quiet discipline elsewhere
- **Responsive**: Down to mobile, visually accessible
- **Reduced motion**: Honored
- **Keyboard focus**: Visible and clear

## Code Structure Plan

### CSS Selector Specificity
- Avoid canceling selectors (e.g., .section and .cta conflicting)
- Use semantic class names
- Padding/margin between sections should be consistent but not canceling

### Components to Build
1. **Hero Section** with distinctive image/visual and CTA columns
2. **Role Showcase** with interactive tabs (not numbered markers unless content is sequential)
3. **Pricing Section** with genuine monthly/yearly toggle
4. **School Directory** with search focus
5. **FAQ Accordion** with plain copy, not labeled above content

## Written Content Guidelines
- Plain verbs, sentence case, no filler
- Describe what something is, not sell it
- Active voice: "Save changes," not "Submit"
- Conversational tone matched to school administration audience
- Each written element does exactly one job

## Mobile Responsivity
- Hero stacks: image on top, CTA below
- Tab nav becomes horizontal scroll or accordion
- Pricing toggle remains functional
- Search remains functional

## Critique Points (self-review)
- Does this read like a generic SaaS landing page, or does it feel specific to school management?
- Is there one memorable element, or is everything competing for attention?
- Are typographic choices deliberate or defaults?
- Does the color palette evoke education/trust or generic tech?
- Is written content functional or filler?