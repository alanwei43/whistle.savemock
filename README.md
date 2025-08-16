# whistle.gateway

```bash
# 自动保存文件到指定目录
pattern gateway://save:D:\\temporary\\mock

pattern gateway://{saveText.yml}
```

**saveText.yml**
```yaml
operator: save
directory: /data/mock
types:
  - json
  - html
```