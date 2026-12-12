import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ANALYTICS_EVENT, CONSENT_KEY, createAnalytics, pageForRoute } from './analytics.js';
import './analytics.css';

// Created only in the explicitly enabled production browser, after hydration.
let tracker;
export function AnalyticsControls({ route, car, article }) {
  const [choice, setChoice] = useState('loading');
  const [editing, setEditing] = useState(false);
  const panel = useRef(null);
  const trigger = useRef(null);
  const page = pageForRoute(route,car,article);
  useEffect(() => {
    tracker ||= createAnalytics(window);
    tracker.setPage(page);
    setChoice(tracker.restore());
    const onEvent = event => tracker.track(event.detail);
    const onStorage = event => {
      if (event.key === CONSENT_KEY || event.key === null) setChoice(tracker.restore());
    };
    window.addEventListener(ANALYTICS_EVENT,onEvent);
    window.addEventListener('storage',onStorage);
    return () => {
      window.removeEventListener(ANALYTICS_EVENT,onEvent);
      window.removeEventListener('storage',onStorage);
    };
  }, []);
  useEffect(() => { tracker?.setPage(page); }, [page?.page_location]);
  useEffect(() => {
    if (editing) { panel.current?.focus(); panel.current?.scrollIntoView({block:'nearest'}); }
  }, [editing]);
  const choose = next => {
    tracker?.choose(next);
    setChoice(next);
    setEditing(false);
    if (editing) trigger.current?.focus();
  };
  const slot = document.getElementById('analytics-consent-slot');
  return <>
    <button ref={trigger} type="button" onClick={() => setEditing(true)}>Statistikinställningar</button>
    {slot && (choice === null || editing) && createPortal(
      <section ref={panel} tabIndex={-1} className="analyticsConsent" aria-label="Valfri besöksstatistik">
        <div><strong>Valfri besöksstatistik</strong>
          <p>Med ditt godkännande använder vi Google Analytics för att förstå hur webbplatsen och rådgivaren används. Du kan avböja eller ändra ditt val när som helst. <a href="/integritet">Dina uppgifter</a>.</p>
        </div>
        <div className="analyticsConsentActions">
          <button type="button" onClick={() => choose('denied')}>Avböj statistik</button>
          <button type="button" onClick={() => choose('granted')}>Tillåt statistik</button>
        </div>
      </section>,slot)}
  </>;
}
