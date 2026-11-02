// Правила Android Auto Backup (план, спайк P5). У бекап іде лише sharedpref
// без SecureStore.xml: ключі SecureStore живуть в Android Keystore і з
// пристрою не виходять, тож відновлений без них SecureStore.xml — мертві дані.
// Файли (зокрема e2ee/ із зашифрованою ідентичністю) і бази не включені взагалі:
// окремий <exclude> для e2ee/ не потрібен, а Android lint відхиляє exclude поза
// include. Те саме, що робить плагін expo-secure-store, але явно в нашому коді,
// щоб оновлення бібліотеки не розширило бекап. Тому expo-secure-store стоїть з
// `configureAndroidBackup: false`.
const fs = require('fs');
const path = require('path');
const {
  AndroidConfig,
  withAndroidManifest,
  withDangerousMod,
} = require('expo/config-plugins');

const BACKUP_RULES = 'sn_backup_rules';
const DATA_EXTRACTION_RULES = 'sn_data_extraction_rules';

const RULES = [
  '<include domain="sharedpref" path="." />',
  '<exclude domain="sharedpref" path="SecureStore.xml" />',
];

const indent = (lines, depth) =>
  lines.map((line) => `${'    '.repeat(depth)}${line}`).join('\n');

// Android 11 і нижче (android:fullBackupContent)
const backupRulesXml = `<?xml version="1.0" encoding="utf-8"?>
<full-backup-content>
${indent(RULES, 1)}
</full-backup-content>
`;

// Android 12+ (android:dataExtractionRules)
const dataExtractionRulesXml = `<?xml version="1.0" encoding="utf-8"?>
<data-extraction-rules>
    <cloud-backup>
${indent(RULES, 2)}
    </cloud-backup>
    <device-transfer>
${indent(RULES, 2)}
    </device-transfer>
</data-extraction-rules>
`;

const withBackupRuleFiles = (config) =>
  withDangerousMod(config, [
    'android',
    async (config) => {
      const xmlDir = path.join(
        config.modRequest.platformProjectRoot,
        'app/src/main/res/xml',
      );
      await fs.promises.mkdir(xmlDir, { recursive: true });
      await fs.promises.writeFile(
        path.join(xmlDir, `${BACKUP_RULES}.xml`),
        backupRulesXml,
      );
      await fs.promises.writeFile(
        path.join(xmlDir, `${DATA_EXTRACTION_RULES}.xml`),
        dataExtractionRulesXml,
      );
      return config;
    },
  ]);

const withBackupRuleAttributes = (config) =>
  withAndroidManifest(config, (config) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(
      config.modResults,
    );
    app.$['android:fullBackupContent'] = `@xml/${BACKUP_RULES}`;
    app.$['android:dataExtractionRules'] = `@xml/${DATA_EXTRACTION_RULES}`;
    return config;
  });

module.exports = (config) =>
  withBackupRuleAttributes(withBackupRuleFiles(config));
