/** @odoo-module **/

import { _t } from "@web/core/l10n/translation";
import { registry } from "@web/core/registry";
import { useService } from "@web/core/utils/hooks";
import { isBarcodeScannerSupported } from "@web/core/barcode/barcode_video_scanner";
import { scanBarcode } from "@web/core/barcode/barcode_dialog";
import { Component, markup, onWillStart, useRef, useState } from "@odoo/owl";

class ScanProductAction extends Component {
    static template = "scan_product.ScanProductAction";

    setup() {
        this.orm = useService("orm");
        this.notification = useService("notification");
        this.barcodeInputRef = useRef("barcodeInput");
        this.state = useState({
            language: "tr_TR",
            availableLanguages: [],
            barcode: "",
            products: [],
            selectedProduct: null,
            searchPerformed: false,
            isSearching: false,
            lastScanSource: null,
        });
        this.isCameraSupported = isBarcodeScannerSupported();

        onWillStart(async () => {
            await this.loadAvailableLanguages();
        });
    }

    async loadAvailableLanguages() {
        const languages = await this.orm.searchRead(
            "res.lang",
            [["active", "=", true]],
            ["name", "code", "flag_image_url"],
            { order: "name asc" }
        );
        this.state.availableLanguages = languages.map((language) => ({
            code: language.code,
            name: language.name,
            flagUrl: language.flag_image_url,
        }));
        if (!this.state.availableLanguages.some((language) => language.code === this.state.language)) {
            this.state.language = this.state.availableLanguages[0]?.code || this.state.language;
        }
    }

    async onLanguageSelect(ev) {
        this.state.language = ev.currentTarget.dataset.langCode;
        if (this.state.barcode) {
            await this.searchProducts();
        }
    }

    focusBarcodeInput() {
        this.barcodeInputRef.el?.focus();
    }

    async onBarcodeKeydown(ev) {
        if (ev.key === "Enter") {
            ev.preventDefault();
            await this.searchProducts();
        }
    }

    async onScanClick() {
        if (!this.isCameraSupported) {
            this.notification.add(_t("Camera scanning is not supported on this device."), {
                type: "warning",
            });
            return;
        }
        try {
            const barcode = await scanBarcode(this.env, "environment");
            if (barcode) {
                await this.applyBarcode(barcode, "camera");
            }
        } catch (error) {
            this.notification.add(error.message || _t("Barcode scan could not be completed."), {
                type: "warning",
            });
        } finally {
            this.focusBarcodeInput();
        }
    }

    getBarcodeCandidates(rawBarcode) {
        const normalizedBarcode = rawBarcode.trim();
        const candidates = new Set([normalizedBarcode]);

        if (/^\d+$/.test(normalizedBarcode)) {
            // Some devices decode UPC-A as 12 digits, others expose it as EAN-13 with a leading 0.
            if (normalizedBarcode.length === 12) {
                candidates.add(`0${normalizedBarcode}`);
            } else if (normalizedBarcode.length === 13 && normalizedBarcode.startsWith("0")) {
                candidates.add(normalizedBarcode.slice(1));
            }
        }

        return [...candidates];
    }

    async applyBarcode(barcode, source = "manual") {
        this.state.barcode = barcode.trim();
        this.state.lastScanSource = source;
        await this.searchProducts();
        this.focusBarcodeInput();
    }

    onBarcodeFocus() {
        this.barcodeInputRef.el?.select();
    }

    async searchProducts() {
        const barcode = this.state.barcode.trim();
        const barcodeCandidates = this.getBarcodeCandidates(barcode);
        this.state.searchPerformed = Boolean(barcode);
        this.state.products = [];
        this.state.selectedProduct = null;

        if (!barcode) {
            this.notification.add(_t("Please enter or scan a barcode first."), {
                type: "warning",
            });
            return;
        }

        this.state.isSearching = true;
        try {
            let products = await this.orm.searchRead(
                "product.product",
                [["barcode", "in", barcodeCandidates]],
                ["display_name", "barcode", "default_code", "description", "name"],
                {
                    limit: 12,
                    context: { lang: this.state.language },
                }
            );

            if (!products.length) {
                products = await this.orm.searchRead(
                    "product.product",
                    ["|", ["barcode", "ilike", barcodeCandidates[0]], ["barcode", "ilike", barcodeCandidates[barcodeCandidates.length - 1]]],
                    ["display_name", "barcode", "default_code", "description", "name"],
                    {
                        limit: 12,
                        context: { lang: this.state.language },
                    }
                );
            }

            this.state.products = products.map((product) => ({
                id: product.id,
                name: product.display_name || product.name,
                barcode: product.barcode,
                default_code: product.default_code,
                description: product.description,
                descriptionMarkup: markup(product.description || ""),
            }));

            if (this.state.products.length === 1) {
                this.state.selectedProduct = this.state.products[0];
            }

            if (!this.state.products.length) {
                this.notification.add(_t("No product was found for this barcode."), {
                    type: "warning",
                });
            }
        } finally {
            this.state.isSearching = false;
        }
    }

    openProductDetailById(ev) {
        const productId = Number(ev.currentTarget.dataset.productId);
        this.state.selectedProduct = this.state.products.find((product) => product.id === productId) || null;
    }

    backToResults() {
        this.state.selectedProduct = null;
        this.focusBarcodeInput();
    }

    get scanSourceLabel() {
        return this.state.lastScanSource === "camera" ? "Kamera ile okutuldu" : "Elle girildi";
    }

    isActiveLanguage(languageCode) {
        return this.state.language === languageCode;
    }
}

registry.category("actions").add("scan_product.main", ScanProductAction);
