import { Card, PageHeader } from '../../components/ui/Glass'

export default function About() {
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Info und Datenschutz" back="/profile" />
      <Card className="flex flex-col gap-3 text-sm">
        <h2 className="m-0 text-lg font-extrabold">Deine Daten bleiben bei dir</h2>
        <p className="m-0">Vita hat kein Konto, keinen Server, keine Analyse und keine Werbung. Alle Einträge liegen in der IndexedDB deines Browsers, Einstellungen im lokalen Speicher. Es werden keine Schriften, Skripte oder Bilder aus dem Netz geladen.</p>
        <p className="m-0">Sicherung und Umzug: In den Einstellungen exportierst du alles als JSON-Datei und importierst sie auf einem anderen Gerät. Wer den Browser-Speicher löscht, verliert die Daten, wenn keine Sicherung existiert.</p>
        <h2 className="m-0 text-lg font-extrabold">Grenzen</h2>
        <p className="m-0">Alle Werte sind Richtwerte nach Mifflin-St Jeor und einfachen Näherungen. Vita ersetzt keine ärztliche, ernährungsmedizinische oder sportmedizinische Beratung und gibt keine Empfehlung zu Medikamenten oder Dosierungen.</p>
        <p className="m-0">Erinnerungen laufen ohne Server nur, solange Vita offen oder aktiv ist. Der Schrittsensor ist experimentell und zählt nur bei geöffneter App.</p>
        <p className="muted m-0">Version 1.0.0</p>
      </Card>
    </div>
  )
}
