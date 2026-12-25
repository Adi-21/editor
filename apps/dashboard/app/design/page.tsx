'use client'

import '@pascal-app/ui/tokens.css'
import '@pascal-app/ui/styles.css'
import {
  BuildStages,
  Button,
  Chip,
  DimensionField,
  EmptyState,
  formatGap,
  formatLength,
  type LibraryItem,
  Loading,
  Message,
  ObjectLibrary,
  ProjectCard,
  RoomTable,
  ShareDialog,
  Slider,
  Swatch,
  Tag,
  Toggle,
  type Tool,
  ToolRail,
  TopBar,
  Upload,
  VersionHistory,
  type View,
  ViewSwitch,
} from '@pascal-app/ui'
import { type ReactNode, useState } from 'react'
import './design.css'

// Every component in the MetaSiti theme, with its states. Rules: wiki/brand/metasiti-theme.md.
// Sample data is the theme's sample project (Palm Grove, flat 1204) and is marked as an example.

const ROOMS = ['Living', 'Kitchen', 'Bedroom', 'Bath', 'Balcony']
const OBJECTS = ['Sofa', 'Bed', 'Table', 'Storage', 'Lighting']
const FINISHES = [
  { name: 'Oak', colour: '#C9A27C' },
  { name: 'Walnut', colour: '#7A4A2B' },
  { name: 'Tile', colour: '#D9D4CC' },
  { name: 'Plaster', colour: '#F4EFE7' },
  { name: 'Brick', colour: '#A5482C' },
]
const LIBRARY: LibraryItem[] = [
  { name: 'Three-seat sofa', kind: 'Sofa', width: 2.1, depth: 0.9 },
  { name: 'Queen bed', kind: 'Bed', width: 1.6, depth: 2.0 },
  { name: 'Dining table', kind: 'Table', width: 1.6, depth: 0.9 },
  { name: 'Wardrobe', kind: 'Storage', width: 1.8, depth: 0.6 },
  { name: 'Floor lamp', kind: 'Lighting', width: 0.4, depth: 0.4 },
]

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="gallery__section">
      <h2>{title}</h2>
      {children}
    </section>
  )
}

export default function Design() {
  const [view, setView] = useState<View>('3d')
  const [tool, setTool] = useState<Tool>('wall')
  const [rooms, setRooms] = useState<string[]>(['Living'])
  const [finish, setFinish] = useState('Oak')
  const [width, setWidth] = useState(2.1)
  const [lamps, setLamps] = useState(true)
  const [share, setShare] = useState(false)
  const [rtl, setRtl] = useState(false)
  const toggle = (list: string[], item: string) =>
    list.includes(item) ? list.filter((x) => x !== item) : [...list, item]

  return (
    <div className="gallery" dir={rtl ? 'rtl' : 'ltr'} lang={rtl ? 'ar' : 'en'}>
      <TopBar
        actions={
          <Button compact icon="share" onClick={() => setShare(true)}>
            Share
          </Button>
        }
        logo={<img alt="MetaSiti" src="/brand/metasiti-logo-small.svg" />}
        onView={setView}
        project="Palm Grove, flat 1204"
        saved
        view={view}
      />

      <main className="gallery__main">
        <div className="gallery__intro">
          <img
            alt="MetaSiti"
            className="gallery__logo"
            src="/brand/metasiti-logo-with-name-on-light.svg"
          />
          <h1>Components</h1>
          <p>
            Every part of the MetaSiti theme, with its states. Sample data is the Palm Grove
            example.
          </p>
          <Toggle label="Arabic, right to left" on={rtl} onChange={setRtl} />
        </div>

        <Section title="Buttons">
          <div className="gallery__row">
            <Button>Start a plan</Button>
            <Button variant="quiet">Cancel</Button>
            <Button variant="delete">Delete the wall</Button>
            <Button disabled>Start a plan</Button>
          </div>
          <div className="gallery__row">
            <Button compact>Save</Button>
            <Button compact variant="quiet">
              Undo
            </Button>
            <Button compact icon="plus" variant="quiet">
              Add a floor
            </Button>
          </div>
          <p className="gallery__note">One main (walnut) button in view at a time.</p>
        </Section>

        <Section title="Tags">
          <div className="gallery__row">
            <Tag tone="live">Live site</Tag>
            <Tag>Draft</Tag>
            <Tag>Walls</Tag>
            <Tag tone="blueprint">Plan approved</Tag>
            <Tag tone="blueprint">1:50</Tag>
            <Tag tone="leaf">Saved</Tag>
            <Tag tone="leaf">Fits</Tag>
            <Tag tone="brick">Delayed</Tag>
            <Tag tone="brick">Does not fit</Tag>
            <Tag tone="outline">On hold</Tag>
          </div>
        </Section>

        <Section title="Filter chips">
          <div className="ms-chips">
            {ROOMS.map((room) => (
              <Chip
                key={room}
                onToggle={() => setRooms((now) => toggle(now, room))}
                selected={rooms.includes(room)}
              >
                {room}
              </Chip>
            ))}
            <Chip disabled onToggle={() => {}} selected={false}>
              Terrace
            </Chip>
          </div>
        </Section>

        <Section title="View switch">
          <div className="gallery__row">
            <ViewSwitch onChange={setView} value={view} />
          </div>
          {rtl && (
            <ViewSwitch
              labels={{ plan: 'المخطط', '3d': 'ثلاثي الأبعاد', walk: 'تجوّل' }}
              onChange={setView}
              value={view}
            />
          )}
        </Section>

        <Section title="Dimension fields">
          <div className="gallery__grid">
            <DimensionField defaultValue="4.60" label="Wall length" />
            <DimensionField
              defaultValue="0.90"
              hint="From one side of the frame to the other."
              label="Door width"
            />
            <DimensionField
              defaultValue="0,9o"
              error="Enter the width in metres, like 0.90."
              label="Door width"
            />
            <DimensionField defaultValue="2.70" disabled label="Ceiling height" />
          </div>
        </Section>

        <Section title="Slider, toggle and swatches">
          <div className="gallery__grid">
            <Slider
              format={formatLength}
              label="Sofa width"
              max={3}
              min={1.2}
              onChange={setWidth}
              value={width}
            />
            <Slider
              disabled
              format={formatLength}
              label="Shelf depth"
              max={0.6}
              min={0.2}
              onChange={() => {}}
              value={0.35}
            />
            <div className="gallery__stack">
              <Toggle label="Lamps" on={lamps} onChange={setLamps} />
              <Toggle disabled label="Sun path" on={false} onChange={() => {}} />
            </div>
          </div>
          <div className="gallery__row">
            {FINISHES.map((f) => (
              <Swatch
                colour={f.colour}
                key={f.name}
                name={f.name}
                onSelect={() => setFinish(f.name)}
                selected={finish === f.name}
              />
            ))}
            <span className="gallery__note">Finish: {finish}</span>
          </div>
        </Section>

        <Section title="Messages">
          <div className="gallery__stack">
            <Message tone="saved">Your plan is saved.</Message>
            <Message tone="warning">This door hits the wardrobe.</Message>
            <Message tone="error">
              The plan did not save. Check your connection and try again.
            </Message>
            <Message tone="saved">It fits, with {formatGap(0.53)} to spare.</Message>
          </div>
        </Section>

        <Section title="Project cards">
          <div className="gallery__cards">
            <ProjectCard
              area={108}
              detail="2 bedrooms"
              href="#"
              name="Palm Grove, flat 1204"
              tags={[
                { label: 'Live site', tone: 'live' },
                { label: 'Walls', tone: 'neutral' },
              ]}
            />
            <ProjectCard
              area={108}
              detail="2 bedrooms"
              name="Palm Grove, flat 1204"
              tags={[
                { label: 'Plan approved', tone: 'blueprint' },
                { label: 'Draft', tone: 'neutral' },
              ]}
            />
          </div>
        </Section>

        <Section title="Build stages">
          <BuildStages current={2} />
        </Section>

        <Section title="Room table">
          <RoomTable
            caption="Example rooms"
            rooms={[
              { name: 'Living', length: 5.2, width: 3.6 },
              { name: 'Kitchen', length: 3.0, width: 2.4 },
              { name: 'Bedroom', length: 3.6, width: 3.2 },
              { name: 'Bath', length: 2.4, width: 1.6 },
            ]}
          />
        </Section>

        <Section title="Tool rail and object library">
          <div className="gallery__editor">
            <ToolRail onChange={setTool} value={tool} />
            <ObjectLibrary items={LIBRARY} kinds={OBJECTS} onPlace={() => {}} />
          </div>
        </Section>

        <Section title="Version history">
          <VersionHistory
            onRestore={() => {}}
            versions={[
              { id: '3', note: 'Moved the kitchen door', when: 'Today, 14:20', current: true },
              { id: '2', note: 'Added the balcony', when: 'Today, 11:05' },
              { id: '1', note: 'First walls', when: 'Yesterday, 18:40' },
            ]}
          />
        </Section>

        <Section title="Upload, loading and empty state">
          <div className="gallery__grid">
            <Upload
              accept="image/*,application/pdf"
              hint="PDF, JPG or PNG."
              label="Upload a floor plan"
              onFiles={() => {}}
            />
            <div className="gallery__stack">
              <Loading label="Raising the walls" />
              <Loading label="Uploading the plan" progress={0.62} />
            </div>
          </div>
          <EmptyState action={<Button variant="quiet">Start a plan</Button>} title="No plans yet">
            Draw your first plan to scale, then switch to 3D.
          </EmptyState>
        </Section>
      </main>

      <ShareDialog
        link="https://metasiti.com/view/example"
        onClose={() => setShare(false)}
        onPrint={() => setShare(false)}
        open={share}
      />
    </div>
  )
}
