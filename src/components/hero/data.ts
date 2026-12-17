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

export type Society = {
  name: string
  territory: string
  /** Leave out to show the society count instead of a logo. */
  logo?: string
  /** Logo width as a share of the node, to balance wide and square marks. */
  logoScale?: number
}

export type Logo = { name: string; src: string }

/** Alternates outer and inner grooves in this order, clockwise. */
export const RECORD_SOCIETIES: Society[] = [
  { name: 'PRS for Music', territory: 'United Kingdom', logo: prs, logoScale: 0.5 },
  { name: 'GEMA', territory: 'Germany', logo: gema, logoScale: 0.46 },
  { name: 'ASCAP', territory: 'United States', logo: ascap, logoScale: 0.66 },
  { name: 'JASRAC', territory: 'Japan', logo: jasrac, logoScale: 0.66 },
  { name: 'SACEM', territory: 'France', logo: sacem, logoScale: 0.58 },
  { name: '200+ societies', territory: 'Worldwide' },
]

export const MARQUEE_LOGOS: Logo[] = [
  { name: 'AACIMH', src: aacimh },
  { name: 'ABRAMUS', src: abramus },
  { name: 'ACAM', src: acam },
  { name: 'ACDAM', src: acdam },
  { name: 'ACUM', src: acum },
  { name: 'ADDAF', src: addaf },
  { name: 'AEI Guatemala', src: aei },
  { name: 'AGADU', src: agadu },
  { name: 'AKKA-LAA', src: akkaLaa },
  { name: 'AKM', src: akm },
  { name: 'ALBAUTOR', src: albautor },
  { name: 'AMAR', src: amar },
]
