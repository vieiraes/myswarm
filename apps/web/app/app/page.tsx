'use client'
import dynamic from 'next/dynamic'

// Everything lives in this browser, so there is nothing to render on the server.
export default dynamic(() => import('../../src/Start.tsx').then(module => module.Start), { ssr: false })
