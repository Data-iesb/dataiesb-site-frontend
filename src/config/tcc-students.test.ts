import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { tccStudents } from './tcc-students'

describe('tccStudents', () => {
  it('registers all 17 TCC 2026.2 students with unique ids', () => {
    expect(tccStudents).toHaveLength(17)
    expect(new Set(tccStudents.map((student) => student.id)).size).toBe(tccStudents.length)
  })

  it('resolves every configured photo to a unique file under public/', () => {
    const hashes = tccStudents.flatMap((student) => {
      if (!student.photoUrl) return []

      const relativePath = decodeURIComponent(student.photoUrl).replace(/^\//, '')
      const photo = readFileSync(join(process.cwd(), 'public', relativePath))
      return [createHash('sha256').update(photo).digest('hex')]
    })

    expect(hashes).toHaveLength(16)
    expect(new Set(hashes).size).toBe(hashes.length)
  })

  it('uses valid http/https URLs for external profile and application links', () => {
    const linkKeys = ['linkedin', 'lattes', 'github', 'appUrl'] as const

    for (const student of tccStudents) {
      for (const key of linkKeys) {
        const value = student[key]
        if (value !== undefined) {
          expect(value).toMatch(/^https?:\/\//)
        }
      }
    }
  })

  it('includes the new registrations, verified photos, and deployed application links', () => {
    const byId = new Map(tccStudents.map((student) => [student.id, student]))

    expect(byId.get('cesar-eustaquio-da-fonseca-filho')).toMatchObject({
      name: 'Cesar Eustaquio da Fonseca Filho',
      photoUrl: '/img/tcc/cesar-eustaquio-da-fonseca-filho.webp',
      linkedin: 'https://www.linkedin.com/in/cesar-fonseca-983557397',
      lattes: 'https://lattes.cnpq.br/7362648954480118',
      github: 'https://github.com/CesarFonseca13',
      appUrl: 'https://breath-dr.vercel.app/',
    })
    expect(byId.get('marley-abe-silva')).toMatchObject({
      name: 'Marley Abe Silva',
      photoUrl: '/img/tcc/marley-abe-silva.webp',
      appUrl: 'https://observatorio.163-176-169-135.sslip.io/',
    })
    expect(byId.get('carlos-henrique-de-brito-teles')).toMatchObject({
      name: 'Carlos Henrique de Brito Teles',
      photoUrl: '/img/tcc/carlos-henrique-de-brito-teles.webp',
      appUrl: 'https://tcccarlos.dataiesb.com/',
    })
    expect(byId.get('matheus-lima-ribeiro')).toMatchObject({
      name: 'Matheus Lima Ribeiro',
      photoUrl: '/img/tcc/matheus-lima-ribeiro.webp',
      appUrl: 'https://tcc-cs2-triagem-1.onrender.com/',
    })
    expect(byId.get('vinicius-de-paula-r-carvalho')).toMatchObject({
      name: 'Vinicius de Paula R Carvalho',
      photoUrl: '/img/tcc/vinicius-de-paula-r-carvalho.webp',
      github: 'https://github.com/Vini0606',
      appUrl: 'https://tecnicas-de-ciencia-de-dados-em-dados-do-instagram-qqlz9knev4u.streamlit.app/',
    })

    const expectedApps: Record<string, string> = {
      'gabriel-cesar-de-franca-pereira': 'https://app.dataiesb.com/atlas-enade/site/',
      'caio-rosendo-jacome': 'https://caiorj2004.github.io/pdad_tipologia_cluster/',
      'enzo-rodrigues-teixeira-de-andrade': 'https://enzordta.github.io/AstroML/',
      'leonardo-borges-silva-braga': 'https://datalock-studio.tech/',
      'piettro-pecidor-nakashoji': 'https://diabetes-tcc.vercel.app/',
      'william-wallace-ribeiro-matos': 'https://tccwilliam.dataiesb.com/',
      'maycon-moriy-abe-machado': 'https://76-13-167-21.sslip.io/',
      'pedro-martins-rodrigues': 'https://app.dataiesb.com/noticia-fake',
      'carlos-henrique-de-brito-teles': 'https://tcccarlos.dataiesb.com/',
      'cesar-eustaquio-da-fonseca-filho': 'https://breath-dr.vercel.app/',
      'marley-abe-silva': 'https://observatorio.163-176-169-135.sslip.io/',
      'matheus-lima-ribeiro': 'https://tcc-cs2-triagem-1.onrender.com/',
      'joel-carolino-farias': 'https://tccjoel.dataiesb.com/',
      'vinicius-de-paula-r-carvalho': 'https://tecnicas-de-ciencia-de-dados-em-dados-do-instagram-qqlz9knev4u.streamlit.app/',
    }
    for (const [id, appUrl] of Object.entries(expectedApps)) {
      expect(byId.get(id)?.appUrl).toBe(appUrl)
    }

    expect(byId.get('luca-adriano-melo-mendonca-soares')?.photoUrl).toBe('/img/team/luca-soares.webp')

    const withoutPhoto = [
      'eduardo-goncalves-barbosa',
    ]
    for (const id of withoutPhoto) {
      expect(byId.get(id)).not.toHaveProperty('photoUrl')
    }
  })
})
