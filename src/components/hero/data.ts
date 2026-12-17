import aacimh from './assets/marquee/aacimh.png'
import abramus from './assets/marquee/abramus.png'
import acam from './assets/marquee/acam.png'
import acdam from './assets/marquee/acdam.png'
import acum from './assets/marquee/acum.png'
import addaf from './assets/marquee/addaf.png'
import aei from './assets/marquee/aei.png'
import agadu from './assets/marquee/agadu.png'
import akkaLaa from './assets/marquee/akka-laa.png'
import akm from './assets/marquee/akm.png'
import albautor from './assets/marquee/albautor.png'
import amar from './assets/marquee/amar.png'
import ascap from './assets/societies/ascap.png'
import gema from './assets/societies/gema.png'
import jasrac from './assets/societies/jasrac.png'
import prs from './assets/societies/prs.png'
import sacem from './assets/societies/sacem.png'

export type Logo = {
  name: string
  src: string
  /** Set to false for logos that are already white artwork. */
  tint?: boolean
}

/**
 * Societies on the faces of the box. The first ten are used on phones, all
 * seventeen on wider screens.
 */
export const SOCIETY_LOGOS: Logo[] = [
  { name: 'PRS for Music', src: prs, tint: false },
  { name: 'ASCAP', src: ascap, tint: false },
  { name: 'GEMA', src: gema, tint: false },
  { name: 'SACEM', src: sacem, tint: false },
  { name: 'JASRAC', src: jasrac, tint: false },
  { name: 'ABRAMUS', src: abramus },
  { name: 'AKM', src: akm },
  { name: 'ACAM', src: acam },
  { name: 'AGADU', src: agadu },
  { name: 'ACUM', src: acum },
  { name: 'AACIMH', src: aacimh },
  { name: 'ACDAM', src: acdam },
  { name: 'ADDAF', src: addaf },
  { name: 'AEI Guatemala', src: aei },
  { name: 'AKKA-LAA', src: akkaLaa },
  { name: 'ALBAUTOR', src: albautor },
  { name: 'AMAR', src: amar },
]
