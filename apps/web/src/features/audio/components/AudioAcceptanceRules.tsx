import {AudioLines,CheckCircle2,ChevronDown,ShieldCheck,TriangleAlert} from "lucide-react";
import styles from "./AudioAcceptanceRules.module.css";
const metrics=[["WAV / FLAC","Master recommandé"],["320 kb/s","MP3 minimum"],["44,1 kHz","Stéréo · 16 bits*"],["24 Mio","Taille maximale"]];
export function AudioAcceptanceRules({official=false}:{official?:boolean}){
 return <section aria-label="Règles d’acceptation des audios" className={styles.rules}>
  <header className={styles.header}>
   <span className={styles.icon}><AudioLines size={24} aria-hidden="true"/></span>
   <div><span className={styles.eyebrow}>STANDARD KÖDÖRÖ · QUALITÉ AUDIO</span>
    <h3>Règles d’acceptation des audios</h3><p>Prépare ton master avant le dépôt pour éviter les corrections.</p></div>
   <span className={styles.badge}><ShieldCheck size={15} aria-hidden="true"/> Contrôle obligatoire</span>
  </header>
  <div className={styles.metrics}>{metrics.map(([value,label])=><div key={value}><strong>{value}</strong><small>{label}</small></div>)}</div>
  <details className={styles.details}>
   <summary><span>Consulter le règlement complet</span><ChevronDown size={18} aria-hidden="true"/></summary>
   <div className={styles.columns}>
    <div className={styles.accept}>
     <h4><CheckCircle2 size={19} aria-hidden="true"/> Fichier conforme</h4>
     <ul>
      <li>WAV ou FLAC original (recommandé) ; MP3 natif à 320 kb/s minimum.</li>
      <li>256 octets à 24 Mio ; durée supérieure à 0 et maximale de 60 minutes.</li>
      <li>Une piste audio stéréo, 44,1 kHz minimum ; WAV/FLAC d’au moins 16 bits.</li>
      <li>Décodage intégral, volume mesurable, crête réelle ≤ −1 dBTP.</li>
      {official?<li>Volume intégré de −24 à −8 LUFS, aucun silence prolongé détecté (à partir de 3 secondes sous −50 dB).</li>:<li>Master final recommandé : −24 à −8 LUFS, sans saturation ni silence prolongé. Le catalogue officiel applique ces critères renforcés.</li>}
      <li>Crédits exacts et droits réellement autorisés.</li>
     </ul>
    </div>
    <div className={styles.reject}>
     <h4><TriangleAlert size={19} aria-hidden="true"/> Refus ou vérification</h4>
     <ul>
      <li>Fichier illisible, codec, taille ou durée non conformes.</li>
      <li>Débit MP3 insuffisant, fréquence ou résolution faible, signal silencieux : demander un nouvel original.</li>
      <li>Canaux non stéréo, crête excessive ou mesure indisponible : vérifier ou corriger.</li>
      {official&&<li>Saturation, volume hors plage ou silence prolongé : soumission bloquée.</li>}
     </ul>
    </div>
   </div>
   <p className={styles.foot}>* 16 bits minimum pour WAV / FLAC. Un contrôle sonore réussi ne vaut pas autorisation de publication : écoute humaine et droits restent à vérifier.</p>
  </details>
 </section>;
}
