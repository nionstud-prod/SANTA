<?php
/**
 * Plugin Name: Погоня за Лисом — Охрана Деда Мороза
 * Plugin URI:  https://example.com/santa-fox-chase
 * Description: 3D зимний раннер «Погоня за Лисом — Охрана Деда Мороза» (2-этапная кампания: городская погоня, спуск с горы в гигантском снежном коме со сбором лыжников, медведей и лосей, 3D кат-сцены, интерактивная QTE-драка с Лисом, возврат во времени и мобильное управление). Встраивается через шорткод [santa_fox_chase].
 * Version:     2.1.0
 * Author:      Santa Fox Chase Studio
 * Requires at least: 5.8
 * Requires PHP: 7.4
 * License:     GPL-2.0-or-later
 * Text Domain: santa-fox-chase
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Strictly validates a CSS length value against a safe allowlist.
 *
 * @param string $value    Raw shortcode attribute value.
 * @param string $fallback Safe default length.
 * @return string Validated CSS length.
 */
function sfc_sanitize_css_length( $value, $fallback ) {
	$trimmed = trim( (string) $value );
	if ( preg_match( '/^\d{1,4}(?:\.\d{1,2})?(?:px|vh|dvh|svh|%|rem|em)$/', $trimmed ) ) {
		return $trimmed;
	}
	return $fallback;
}

/**
 * Render the [santa_fox_chase] shortcode.
 *
 * Supported attributes:
 * - height        Desktop height (default: 720px)
 * - mobile_height Mobile height (default: 100dvh)
 * - stage         Starting stage 1..2 (default: 1)
 * - autostart     "1" to skip title screen, "0" to show loading/title (default: 0)
 *
 * @param array<string, string> $atts Shortcode attributes.
 * @return string HTML output.
 */
function sfc_render_game_shortcode( $atts ) {
	$atts = shortcode_atts(
		array(
			'height'        => '720px',
			'mobile_height' => '100dvh',
			'stage'         => '1',
			'autostart'     => '0',
		),
		$atts,
		'santa_fox_chase'
	);

	$stage = intval( $atts['stage'] );
	if ( $stage < 1 || $stage > 2 ) {
		$stage = 1;
	}

	$autostart = ( '1' === (string) $atts['autostart'] || 'true' === strtolower( (string) $atts['autostart'] ) ) ? '1' : '0';

	$desktop_height = sfc_sanitize_css_length( $atts['height'], '720px' );
	$mobile_height  = sfc_sanitize_css_length( $atts['mobile_height'], '100dvh' );

	$app_url = plugins_url( 'app/index.html', __FILE__ );
	$query   = array( 'stage' => (string) $stage );
	if ( '1' === $autostart ) {
		$query['autostart'] = '1';
	}
	$iframe_src = add_query_arg( $query, $app_url );

	static $instance = 0;
	$instance++;
	$wrapper_id = 'sfc-game-wrap-' . $instance;

	$style_once = '';
	if ( 1 === $instance ) {
		$style_once = '<style>
.sfc-game-shell {
	position: relative;
	width: 100%;
	max-width: 1280px;
	margin: 18px auto;
	border-radius: 16px;
	overflow: hidden;
	background: #061020;
	box-shadow: 0 20px 55px rgba(4, 12, 28, 0.45);
	border: 1px solid rgba(165, 224, 255, 0.22);
}
.sfc-game-frame {
	display: block;
	width: 100%;
	height: var(--sfc-desktop-h, 720px);
	min-height: 540px;
	border: 0;
	background: #061020;
}
@media (max-width: 768px) {
	.sfc-game-shell {
		position: relative;
		left: 50%;
		right: 50%;
		width: 100vw;
		max-width: none;
		margin: 0 -50vw;
		border-radius: 0;
		border: 0;
		box-shadow: none;
	}
	.sfc-game-frame {
		width: 100vw;
		height: var(--sfc-mobile-h, 100dvh);
		min-height: 100dvh;
	}
}
</style>';
	}

	$inline_style = sprintf(
		'--sfc-desktop-h:%s;--sfc-mobile-h:%s;',
		esc_attr( $desktop_height ),
		esc_attr( $mobile_height )
	);

	$html  = $style_once;
	$html .= '<div id="' . esc_attr( $wrapper_id ) . '" class="sfc-game-shell" style="' . $inline_style . '">';
	$html .= '<iframe class="sfc-game-frame" src="' . esc_url( $iframe_src ) . '" title="' . esc_attr__( 'Погоня за Лисом — Охрана Деда Мороза', 'santa-fox-chase' ) . '" allow="autoplay; fullscreen" allowfullscreen sandbox="allow-scripts allow-same-origin" referrerpolicy="no-referrer" loading="lazy"></iframe>';
	$html .= '</div>';

	return $html;
}

add_shortcode( 'santa_fox_chase', 'sfc_render_game_shortcode' );
