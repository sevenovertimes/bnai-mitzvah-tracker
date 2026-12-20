import { useEffect, useState, type FormEvent } from 'react';
import {
  Building2,
  CheckCircle2,
  Clock,
  Globe,
  Mail,
  MapPin,
  Phone,
  Save,
  Sliders,
  UserCheck,
} from 'lucide-react';
import type { ActiveRole, TempleConfig } from '../types/models';

export type TempleSettingsFormValues = Omit<
  TempleConfig,
  'founderUid' | 'createdAt' | 'updatedAt'
>;

interface TempleSettingsSectionProps {
  role: ActiveRole;
  config: TempleSettingsFormValues;
  onSave: (values: TempleSettingsFormValues) => Promise<void>;
}

const DENOMINATIONS = [
  '',
  'Reform',
  'Conservative / Egalitarian',
  'Reconstructionist',
  'Orthodox / Modern Orthodox',
  'Jewish Renewal',
  'Humanistic',
  'Independent / Pluralistic',
];

export function TempleSettingsSection({
  role,
  config,
  onSave,
}: TempleSettingsSectionProps) {
  const isAdmin = role === 'temple_admin';

  const [congregationName, setCongregationName] = useState(config.congregationName);
  const [denomination, setDenomination] = useState(config.denomination || '');
  const [streetAddress, setStreetAddress] = useState(config.streetAddress || '');
  const [cityStateZip, setCityStateZip] = useState(config.cityStateZip || '');
  const [phone, setPhone] = useState(config.phone || '');
  const [contactEmail, setContactEmail] = useState(config.contactEmail || '');
  const [websiteUrl, setWebsiteUrl] = useState(config.websiteUrl || '');
  const [defaultLocation, setDefaultLocation] = useState(
    config.defaultLocation || 'Main Sanctuary'
  );
  const [coordinatorName, setCoordinatorName] = useState(
    config.coordinatorName || ''
  );
  const [coordinatorEmail, setCoordinatorEmail] = useState(
    config.coordinatorEmail || ''
  );
  const [officeHours, setOfficeHours] = useState(config.officeHours || '');
  const [inIsraelDefault, setInIsraelDefault] = useState(
    Boolean(config.inIsraelDefault)
  );
  const [mitzvahHoursGoal, setMitzvahHoursGoal] = useState(
    config.mitzvahHoursGoal ?? 18
  );
  const [welcomeNote, setWelcomeNote] = useState(config.welcomeNote || '');

  const [busy, setBusy] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    setCongregationName(config.congregationName);
    setDenomination(config.denomination || '');
    setStreetAddress(config.streetAddress || '');
    setCityStateZip(config.cityStateZip || '');
    setPhone(config.phone || '');
    setContactEmail(config.contactEmail || '');
    setWebsiteUrl(config.websiteUrl || '');
    setDefaultLocation(config.defaultLocation || 'Main Sanctuary');
    setCoordinatorName(config.coordinatorName || '');
    setCoordinatorEmail(config.coordinatorEmail || '');
    setOfficeHours(config.officeHours || '');
    setInIsraelDefault(Boolean(config.inIsraelDefault));
    setMitzvahHoursGoal(config.mitzvahHoursGoal ?? 18);
    setWelcomeNote(config.welcomeNote || '');
  }, [config]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!congregationName.trim()) return;
    setBusy(true);
    setSavedNotice(null);
    try {
      let cleanWebsite = websiteUrl.trim();
      if (cleanWebsite && !/^https?:\/\//i.test(cleanWebsite)) {
        cleanWebsite = `https://${cleanWebsite}`;
      }
      await onSave({
        congregationName: congregationName.trim().slice(0, 120),
        denomination: denomination.trim().slice(0, 80),
        streetAddress: streetAddress.trim().slice(0, 200),
        cityStateZip: cityStateZip.trim().slice(0, 120),
        phone: phone.trim().slice(0, 40),
        contactEmail: contactEmail.trim().toLowerCase().slice(0, 200),
        websiteUrl: cleanWebsite.slice(0, 300),
        defaultLocation: defaultLocation.trim().slice(0, 140),
        coordinatorName: coordinatorName.trim().slice(0, 120),
        coordinatorEmail: coordinatorEmail.trim().toLowerCase().slice(0, 200),
        officeHours: officeHours.trim().slice(0, 160),
        inIsraelDefault,
        mitzvahHoursGoal: Math.max(
          1,
          Math.min(200, Number(mitzvahHoursGoal) || 18)
        ),
        welcomeNote: welcomeNote.trim().slice(0, 1000),
      });
      setSavedNotice(
        'Congregational settings saved. Updated temple identity, contact info, and defaults are now live across all portals.'
      );
    } finally {
      setBusy(false);
    }
  }

  if (!isAdmin) {
    return (
      <div className="empty-state">
        <h3>Temple Admin Access Required</h3>
        <p>
          Only Temple Administrators can edit congregational name, address, office phone, and B’nai Mitzvah program defaults.
        </p>
      </div>
    );
  }

  const fullAddress = [streetAddress.trim(), cityStateZip.trim()]
    .filter(Boolean)
    .join(', ');

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Congregational Settings</h1>
          <p className="page-subtitle">
            Manage your synagogue’s name, location, office phone, B’nai Mitzvah coordinator contact info, and program defaults shown to families and clergy.
          </p>
        </div>
      </header>

      {savedNotice && (
        <div className="alert-banner alert-info" role="status">
          <span>
            <CheckCircle2 size={15} style={{ verticalAlign: -2, marginRight: 6 }} />
            {savedNotice}
          </span>
        </div>
      )}

      <form className="stack-list" onSubmit={handleSubmit}>
        <section className="surface-card">
          <div className="card-header">
            <h2 className="card-title">
              <Building2 size={18} style={{ verticalAlign: -3, marginRight: 6 }} />
              Synagogue Identity & Location
            </h2>
          </div>

          <div className="form-grid">
            <div className="form-row-2">
              <div className="field">
                <label htmlFor="cfg-name">Temple / Congregation Name *</label>
                <input
                  id="cfg-name"
                  required
                  maxLength={120}
                  placeholder="e.g., Congregation Beit Shalom"
                  value={congregationName}
                  onChange={(e) => setCongregationName(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="cfg-denom">Movement / Affiliation</label>
                <select
                  id="cfg-denom"
                  value={denomination}
                  onChange={(e) => setDenomination(e.target.value)}
                >
                  {DENOMINATIONS.map((d) => (
                    <option key={d || 'none'} value={d}>
                      {d || 'Not specified'}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-row-2">
              <div className="field">
                <label htmlFor="cfg-street">Street Address</label>
                <input
                  id="cfg-street"
                  maxLength={200}
                  placeholder="e.g., 1800 Olive Tree Boulevard"
                  value={streetAddress}
                  onChange={(e) => setStreetAddress(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="cfg-city">City, State & ZIP / Postal Code</label>
                <input
                  id="cfg-city"
                  maxLength={120}
                  placeholder="e.g., Brookline, MA 02445"
                  value={cityStateZip}
                  onChange={(e) => setCityStateZip(e.target.value)}
                />
              </div>
            </div>

            <div className="form-row-2">
              <div className="field">
                <label htmlFor="cfg-sanctuary">Default Ceremony / Rehearsal Location</label>
                <input
                  id="cfg-sanctuary"
                  maxLength={140}
                  placeholder="e.g., Main Sanctuary"
                  value={defaultLocation}
                  onChange={(e) => setDefaultLocation(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="cfg-web">Synagogue Website URL</label>
                <input
                  id="cfg-web"
                  type="url"
                  maxLength={300}
                  placeholder="https://yourcongregation.org"
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                />
              </div>
            </div>
          </div>
        </section>

        <section className="surface-card">
          <div className="card-header">
            <h2 className="card-title">
              <Phone size={18} style={{ verticalAlign: -3, marginRight: 6 }} />
              Office & B’nai Mitzvah Contact Info
            </h2>
          </div>

          <div className="form-grid">
            <div className="form-row-3">
              <div className="field">
                <label htmlFor="cfg-phone">Main Office Phone</label>
                <input
                  id="cfg-phone"
                  type="tel"
                  maxLength={40}
                  placeholder="(617) 555-0184"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="cfg-email">Main Office Email</label>
                <input
                  id="cfg-email"
                  type="email"
                  maxLength={200}
                  placeholder="office@yourcongregation.org"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="cfg-hours">Office Hours</label>
                <input
                  id="cfg-hours"
                  maxLength={160}
                  placeholder="Mon–Thu 9am–5pm · Fri 9am–2pm"
                  value={officeHours}
                  onChange={(e) => setOfficeHours(e.target.value)}
                />
              </div>
            </div>

            <div className="form-row-2">
              <div className="field">
                <label htmlFor="cfg-coord-name">B’nai Mitzvah Coordinator / Education Director</label>
                <input
                  id="cfg-coord-name"
                  maxLength={120}
                  placeholder="e.g., Hannah Weiss, B'nai Mitzvah Coordinator"
                  value={coordinatorName}
                  onChange={(e) => setCoordinatorName(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="cfg-coord-email">Coordinator Email</label>
                <input
                  id="cfg-coord-email"
                  type="email"
                  maxLength={200}
                  placeholder="bnaimitzvah@yourcongregation.org"
                  value={coordinatorEmail}
                  onChange={(e) => setCoordinatorEmail(e.target.value)}
                />
              </div>
            </div>
          </div>
        </section>

        <section className="surface-card">
          <div className="card-header">
            <h2 className="card-title">
              <Sliders size={18} style={{ verticalAlign: -3, marginRight: 6 }} />
              Program Defaults & Family Welcome Note
            </h2>
          </div>

          <div className="form-grid">
            <div className="form-row-2">
              <div className="field">
                <label htmlFor="cfg-goal">Default Mitzvah Project Hours Goal</label>
                <input
                  id="cfg-goal"
                  type="number"
                  min={1}
                  max={200}
                  value={mitzvahHoursGoal}
                  onChange={(e) => setMitzvahHoursGoal(Number(e.target.value))}
                />
              </div>
              <div className="field">
                <label htmlFor="cfg-cal-schedule">Default Torah Reading Calendar</label>
                <select
                  id="cfg-cal-schedule"
                  value={inIsraelDefault ? 'israel' : 'diaspora'}
                  onChange={(e) => setInIsraelDefault(e.target.value === 'israel')}
                >
                  <option value="diaspora">Diaspora Schedule (outside Israel)</option>
                  <option value="israel">Israel Schedule</option>
                </select>
              </div>
            </div>

            <div className="field">
              <label htmlFor="cfg-welcome">Family Portal & Intake Welcome Message</label>
              <textarea
                id="cfg-welcome"
                rows={3}
                maxLength={1000}
                placeholder="Share a warm welcome message, handbook reminders, or contact instructions for incoming families..."
                value={welcomeNote}
                onChange={(e) => setWelcomeNote(e.target.value)}
              />
            </div>

            <div className="form-actions">
              <button
                type="submit"
                id="btn-save-temple-settings"
                className="btn btn-primary"
                disabled={busy}
              >
                <Save size={15} />
                {busy ? 'Saving Settings…' : 'Save Congregational Settings'}
              </button>
            </div>
          </div>
        </section>

        <section className="surface-card" style={{ background: 'var(--bg-canvas)' }}>
          <div className="card-header" style={{ marginBottom: 10 }}>
            <h2 className="card-title" style={{ fontSize: 16 }}>
              Live Preview — Contact Card Shown in Family Portal & Intake Site
            </h2>
          </div>
          <div className="item-card">
            <div style={{ fontFamily: 'var(--font-serif)', fontSize: 20, fontWeight: 600 }}>
              {congregationName || 'Your Congregation'}
              {denomination && (
                <span
                  style={{
                    fontFamily: 'var(--font-sans)',
                    fontSize: 12.5,
                    fontWeight: 500,
                    color: 'var(--ink-muted)',
                    marginLeft: 10,
                  }}
                >
                  · {denomination}
                </span>
              )}
            </div>
            {welcomeNote && (
              <p className="item-body" style={{ marginTop: 8 }}>
                {welcomeNote}
              </p>
            )}
            <div className="student-meta-strip" style={{ marginTop: 12 }}>
              {fullAddress && (
                <span className="meta-item">
                  <MapPin size={14} /> {fullAddress}
                </span>
              )}
              {phone && (
                <span className="meta-item">
                  <Phone size={14} /> {phone}
                </span>
              )}
              {contactEmail && (
                <span className="meta-item">
                  <Mail size={14} /> {contactEmail}
                </span>
              )}
              {websiteUrl && (
                <span className="meta-item">
                  <Globe size={14} /> {websiteUrl}
                </span>
              )}
              {coordinatorName && (
                <span className="meta-item">
                  <UserCheck size={14} /> {coordinatorName}
                  {coordinatorEmail ? ` (${coordinatorEmail})` : ''}
                </span>
              )}
              {officeHours && (
                <span className="meta-item">
                  <Clock size={14} /> {officeHours}
                </span>
              )}
            </div>
          </div>
        </section>
      </form>
    </div>
  );
}
