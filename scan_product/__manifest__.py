# -*- coding: utf-8 -*-
{
    "name": "Pharma Scan Product",
    "summary": "Fullscreen product scan entry screen for pharmacy kiosks",
    "version": "19.0.1.0.0",
    "category": "Inventory/Barcode",
    "license": "LGPL-3",
    "author": "PharmaScan",
    "depends": ["web", "product"],
    "data": [
        "views/scan_product_menu.xml",
    ],
    "assets": {
        "web.assets_backend": [
            "scan_product/static/src/actions/scan_product_action.js",
            "scan_product/static/src/actions/scan_product_action.xml",
            "scan_product/static/src/scss/scan_product.scss",
        ],
    },
    "application": True,
    "installable": True,
}

