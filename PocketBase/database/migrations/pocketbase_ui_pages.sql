CREATE TABLE IF NOT EXISTS public.pocketbase_ui_pages (
  route text PRIMARY KEY,
  title text NOT NULL,
  source_file text NOT NULL,
  summary_zh text NOT NULL
);
INSERT INTO public.pocketbase_ui_pages (route,title,source_file,summary_zh) VALUES
('#/logs','Logs','ui/src/logs/pageLogs.js','按条件筛选请求日志，查看统计图与详情'),
('#/settings','Application settings','ui/src/settings/application/pageApplicationSettings.js','配置应用名称和访问地址'),
('#/settings/mail','Mail settings','ui/src/settings/mail/pageMailSettings.js','配置邮件发送并测试发信'),
('#/settings/storage','File storage','ui/src/settings/storage/pageStorageSettings.js','配置文件存储和 S3 连接'),
('#/settings/backups','Backups','ui/src/settings/backups/pageBackupsSettings.js','管理数据库与文件备份'),
('#/settings/crons','Crons','ui/src/settings/crons/pageCronsSettings.js','查看定时任务及执行计划')
ON CONFLICT (route) DO NOTHING;
SELECT count(*) OVER () AS total, title, route, summary_zh, source_file
FROM public.pocketbase_ui_pages ORDER BY route;
