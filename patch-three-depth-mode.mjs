// Adds renderer.setDepthMode( 'standard' | 'log' | 'reversed' ) to three.js,
// so the depth formula can change while the page is running.
//
// Run once from your project folder (the one with node_modules):
//     node patch-three-depth-mode.mjs
// Then restart Vite with its cache cleared:
//     npx vite --force
//
// Made for three.js r187 (npm 0.187.x). It edits node_modules/three/build/three.module.js,
// so run it again after every `npm install`.

import fs from 'node:fs'
import path from 'node:path'

const file = path.resolve( process.argv[ 2 ] ?? 'node_modules/three/build/three.module.js' )
let code = fs.readFileSync( file, 'utf8' )

if ( code.includes( 'this.setDepthMode = function' ) ) {

	console.log( 'Already patched:', file )
	process.exit( 0 )

}

const edits = [
	{
		why: 'WebGLPrograms: stop freezing the log setting at startup',
		find: '\tconst logarithmicDepthBuffer = capabilities.logarithmicDepthBuffer;\n\n',
		replace: '',
	},
	{
		why: 'WebGLPrograms: read the log setting every time a shader is built',
		find: '\t\t\tlogarithmicDepthBuffer: logarithmicDepthBuffer,\n',
		replace: '\t\t\tlogarithmicDepthBuffer: capabilities.logarithmicDepthBuffer,\n',
	},
	{
		why: 'WebGLRenderer: switch cameras back out of reversed depth too',
		find: '\t\t\t\tconst reversedDepthBuffer = state.buffers.depth.getReversed();\n\n\t\t\t\tif ( reversedDepthBuffer && camera.reversedDepth !== true ) {\n\n\t\t\t\t\tcamera._reversedDepth = true;\n',
		replace: '\t\t\t\tconst reversedDepthBuffer = state.buffers.depth.getReversed();\n\n\t\t\t\tif ( camera.reversedDepth !== reversedDepthBuffer ) {\n\n\t\t\t\t\tcamera._reversedDepth = reversedDepthBuffer;\n',
	},
	{
		why: 'WebGLRenderer: remember which depth mode each shader was built for',
		find: '\t\t\tmaterialProperties.toneMapping = parameters.toneMapping;\n\n\t\t}',
		replace: '\t\t\tmaterialProperties.toneMapping = parameters.toneMapping;\n\t\t\tmaterialProperties.logarithmicDepthBuffer = parameters.logarithmicDepthBuffer;\n\t\t\tmaterialProperties.reversedDepthBuffer = parameters.reversedDepthBuffer;\n\n\t\t}',
	},
	{
		why: 'WebGLRenderer: rebuild a shader when the depth mode has changed',
		find: '\t\t\t\t} else if ( materialProperties.outputColorSpace !== colorSpace || materialProperties.toneMapping !== toneMapping ) {',
		replace: '\t\t\t\t} else if ( materialProperties.logarithmicDepthBuffer !== capabilities.logarithmicDepthBuffer || materialProperties.reversedDepthBuffer !== state.buffers.depth.getReversed() ) {\n\n\t\t\t\t\tneedsProgramChange = true;\n\n\t\t\t\t} else if ( materialProperties.outputColorSpace !== colorSpace || materialProperties.toneMapping !== toneMapping ) {',
	},
	{
		why: 'WebGLRenderer: add renderer.setDepthMode()',
		find: '\t\t/**\n\t\t * Frees the GPU-related resources allocated by this instance. Call this\n\t\t * method whenever this instance is no longer used in your app.\n\t\t */\n\t\tthis.dispose = function () {\n\n\t\t\tcanvas.removeEventListener(',
		replace: [
			'\t\t/**',
			'\t\t * Switches the depth buffer formula while the app is running.',
			'\t\t *',
			'\t\t * @param {(\'standard\'|\'log\'|\'reversed\')} mode - The depth mode.',
			'\t\t * @return {string} The mode actually in use. Reversed needs EXT_clip_control.',
			'\t\t */',
			'\t\tthis.setDepthMode = function ( mode ) {',
			'',
			'\t\t\tconst reversed = mode === \'reversed\' && extensions.has( \'EXT_clip_control\' );',
			'',
			'\t\t\tcapabilities.logarithmicDepthBuffer = ( mode === \'log\' );',
			'\t\t\tstate.buffers.depth.setReversed( reversed );',
			'',
			'\t\t\tif ( mode === \'reversed\' && reversed === false ) warn( \'WebGLRenderer: EXT_clip_control is missing, so reversed depth falls back to standard.\' );',
			'',
			'\t\t\treturn reversed ? \'reversed\' : ( mode === \'log\' ? \'log\' : \'standard\' );',
			'',
			'\t\t};',
			'',
			'\t\t/**\n\t\t * Frees the GPU-related resources allocated by this instance. Call this\n\t\t * method whenever this instance is no longer used in your app.\n\t\t */\n\t\tthis.dispose = function () {\n\n\t\t\tcanvas.removeEventListener(',
		].join( '\n' ),
	},
]

for ( const { why, find, replace } of edits ) {

	const count = code.split( find ).length - 1

	if ( count !== 1 ) {

		console.error( `Stopped, nothing was changed. Could not apply "${ why }": found ${ count } matches instead of 1.` )
		console.error( 'This script is made for three.js r187. Check your version with: npm ls three' )
		process.exit( 1 )

	}

	code = code.replace( find, () => replace )

}

fs.writeFileSync( file, code )
console.log( 'Patched', file )
console.log( 'Now restart Vite with: npx vite --force' )
