import { FilePenLine, QrCode } from "lucide-react";
import { TabsList, TabsTrigger } from "./ui/tabs";
import styles from "./mobile-navigation.module.css";

export default function MobileNavigation({ active }) {
  return (
    <nav
      className={`mobile-navigation ${styles.navigation}`}
      data-active={active === "preview" ? "preview" : "content"}
      aria-label="页面导航"
    >
      <TabsList className={styles.tabList} aria-label="内容与预览">
        <span className={styles.indicator} aria-hidden="true">
          <span className={styles.backdrop} />
        </span>
        <TabsTrigger className={styles.tab} value="content">
          <span className={styles.icon} aria-hidden="true">
            <FilePenLine size={24} strokeWidth={1.8} />
          </span>
          <span className={styles.label}>内容</span>
        </TabsTrigger>
        <TabsTrigger className={styles.tab} value="preview">
          <span className={styles.icon} aria-hidden="true">
            <QrCode size={24} strokeWidth={1.8} />
          </span>
          <span className={styles.label}>预览</span>
        </TabsTrigger>
      </TabsList>
    </nav>
  );
}
