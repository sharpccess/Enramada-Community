<?php

if (!defined('SOFTACULOUS')) {
	die('Hacking Attempt');
}

function __requirements() {
	global $__settings, $error, $software;

	if (version_compare(PHP_VERSION, '7.0.0', '<')) {
		$error[] = '{{err_php_version}}';
		return false;
	}

	return true;
}

function __upgrade($version_from = '') {
	global $__settings, $error, $software, $notes;

	__requirements();
	if (!empty($error)) {
		return false;
	}

	$softpath = rtrim($__settings['softpath'], '/\\');
	$dataDir = $softpath . '/data';
	$mapsDir = $dataDir . '/maps';

	if (!is_dir($dataDir)) {
		@smkdir($dataDir, 0775);
	}
	if (!is_dir($mapsDir)) {
		@smkdir($mapsDir, 0775);
	}
	if (is_dir($dataDir)) {
		@schmod($dataDir, 0775);
	}
	if (is_dir($mapsDir)) {
		@schmod($mapsDir, 0775);
	}

	if (!is_dir($dataDir) || !is_writable($dataDir)) {
		$error[] = '{{err_data_not_writable}}';
		return false;
	}
	if (!is_dir($mapsDir) || !is_writable($mapsDir)) {
		$error[] = '{{err_maps_not_writable}}';
		return false;
	}

	return true;
}
