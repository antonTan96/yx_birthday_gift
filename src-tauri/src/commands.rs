use std::fs;
use std::path::PathBuf;
use tauri::Result;
use tauri::Error;
use aes_gcm::{
    aead::{Aead, KeyInit},
    Aes256Gcm, Nonce, Key // Or `Aes128Gcm`
};
use serde_json::Value;

use std::sync::Mutex;

static THOUGHTS: Mutex<Vec<Value>> = Mutex::new(Vec::new());
static REFRESH_FLAG: Mutex<bool> = Mutex::new(true);

#[tauri::command]
pub fn read_file(file_path: String) -> Result<String> {
    let path = PathBuf::from(file_path);
    println!("file path: {}", path.display());
    match fs::read_to_string(path) {
        Ok(content) => Ok(content),          // Return the file content on success
        Err(err) => Err(err.into()),         // Convert the error to a Tauri-compatible error
    }
}

#[tauri::command]
pub fn get_num_files(dir: String) -> Result<usize> {
    let path = PathBuf::from(dir);
    println!("dir path: {}", path.display());

    let entries = fs::read_dir(path).map_err(|e| tauri::Error::from(e))?;
    Ok(entries.count())
}

#[tauri::command]
pub fn get_max_filenum(dir: String) -> Result<usize> {
    let path = PathBuf::from(dir);
    println!("dir path: {}", path.display());

    let entries = fs::read_dir(path).map_err(|e| tauri::Error::from(e))?;
    let mut curMax = 1;
    for entry in entries {
        if let Ok(entry) = entry {
            // Here, `entry` is a `DirEntry`.
            let rawText = entry.file_name().into_string().unwrap();
            //remove .json
            let textNum = &rawText[0..rawText.len()-5];
            curMax = curMax.max(textNum.parse().unwrap());
        }   
    }
    Ok(curMax)
}

#[tauri::command]
pub fn get_data_file_path(path: String) -> Result<String> {
    let data_directory = std::env::var("DATA_DIR").unwrap();
    let data_directory = PathBuf::from(data_directory);
    let file_path = data_directory.join(path);
    Ok(file_path.to_string_lossy().to_string())
}

// TODO: move this somewhere eventually
#[tauri::command]
pub fn encrypt_file() {

    let file_destination = PathBuf::from("./data/extras/encrypt.txt");
    println!("file_destination: {}", file_destination.display());

    let encrypted_file = PathBuf::from("./data/extras/encrypted_file.bin");
    let plaintext = fs::read_to_string(file_destination).unwrap();

    // Generate a random key
    let key = Key::<Aes256Gcm>::from_slice(b"12345678901234567890123456789012");
    let cipher = Aes256Gcm::new(key);

    // Generate a random nonce
    let nonce = Nonce::from_slice(b"unique nonce");

    println!("Nonce: {:?}", nonce);

    // Encrypt the plaintext
    let ciphertext = cipher.encrypt(nonce, plaintext.as_ref()).unwrap();
    println!("Ciphertext: {:?}", ciphertext);

    // Write nonce and ciphertext to the file
    let mut output = nonce.to_vec(); // Start with the nonce
    output.extend(ciphertext); // Append the ciphertext
    fs::write(encrypted_file, output).unwrap();

    println!("File encrypted successfully!");
}

#[tauri::command]
pub fn decrypt_file() {


    let encrypted_file = PathBuf::from("./data/extras/encrypted_file.bin");
    let ciphertext = fs::read(encrypted_file).unwrap(); // Read as bytes

    // Split the nonce and the ciphertext
    let (nonce, ciphertext) = ciphertext.split_at(12); // 12 bytes for the nonce
    println!("Nonce: {:?}", nonce);
    println!("Ciphertext: {:?}", ciphertext);

    // Use the same key as in encryption
    let key = Key::<Aes256Gcm>::from_slice(b"12345678901234567890123456789012");
    let cipher = Aes256Gcm::new(key);

    // Decrypt the ciphertext
    let decrypted = match cipher.decrypt(Nonce::from_slice(nonce), ciphertext.as_ref()) {
        Ok(plaintext) => {
            println!("Decryption successful: {:?}", String::from_utf8_lossy(&plaintext));
            plaintext
        }
        Err(e) => {
            eprintln!("Decryption failed: {}", e);
            vec![]
        }
    };

    // Write the decrypted text to a file
    let data_directory = std::env::var("DATA_DIR").unwrap();
    let data_directory = PathBuf::from(data_directory);
    let decrypted_file = data_directory.join("decrypted.txt");
    fs::write(decrypted_file, decrypted).unwrap();
    println!("Decrypted file written successfully!");
}


#[tauri::command]
pub fn save_thought(content: String)  {
    
    let thought_directory = PathBuf::from(get_data_file_path("thoughts".to_string()).unwrap());
    if !thought_directory.exists() {
        fs::create_dir(thought_directory.clone()).unwrap();
    } 
    let file_num: isize = get_max_filenum(thought_directory.clone().to_string_lossy().to_string()).unwrap().try_into().unwrap();
    let file_path = thought_directory.join(format!("{}.json", file_num + 1));

    
    fs::write(file_path.clone(), "[]").unwrap();
    let dt = chrono::Local::now();
    
    let content : Value = serde_json::json!({
        "id": file_num + 2,
        "content": content,
        "time": dt.format("%Y-%m-%d %H:%M:%S").to_string()
    });
    
    fs::write(file_path, serde_json::to_string_pretty(&content).unwrap()).unwrap();
    let mut refresh = REFRESH_FLAG.lock().unwrap();
    *refresh = true;
    
}

#[tauri::command]
pub fn get_thoughts(start:usize, end:usize) -> Result<Vec<Value>> {
    let mut refresh = REFRESH_FLAG.lock().unwrap();
    let mut thoughts = THOUGHTS.lock().unwrap();
    if *refresh {
        println!("reading file system");
        let thought_directory = PathBuf::from(get_data_file_path("thoughts".to_string()).unwrap());
        let mut entries = fs::read_dir(thought_directory).map_err(|e| tauri::Error::from(e))?;
        *thoughts = entries.map(|element| serde_json::from_str(&fs::read_to_string(element.unwrap().path()).unwrap()).unwrap()).collect();        
        *refresh = false;
        thoughts.sort_by(|a,b| a["id"].as_u64().cmp(&b["id"].as_u64()));
    }
    
    Ok(thoughts[start..end.min(thoughts.len())].to_vec())
}

#[tauri::command]
pub fn delete_thought(id:usize) -> Result<()> {
    let thought_directory = PathBuf::from(get_data_file_path("thoughts".to_string()).unwrap());
    if !thought_directory.exists() {
        return Err(Error::AssetNotFound("Directory does not exist".to_string()));
    } 
    let mut file = thought_directory.clone();
    file.push(format!("{}.json",id-1));
    if !file.exists() {
        return Err(Error::AssetNotFound("File does not exist".to_string()));
    } 
    let name = file.file_name();
    fs::remove_file(file.clone())?;
    let mut thoughts = THOUGHTS.lock().unwrap();
    for i in 0..thoughts.len() {
        if thoughts[i]["id"] == id {
            thoughts.remove(i);
            println!("{:?} deleted", name);
            break;    
        }
    }
    let mut refresh = REFRESH_FLAG.lock().unwrap();
    *refresh = true;
    Ok(())
}

#[tauri::command]
pub fn edit_thought(id:usize, content:String) ->Result<()> {
    let thought_directory = PathBuf::from(get_data_file_path("thoughts".to_string()).unwrap());
    if !thought_directory.exists() {
        return Err(Error::AssetNotFound("Directory does not exist".to_string()));
    } 
    let mut file = thought_directory.clone();
    file.push(format!("{}.json",id-1));
    if !file.exists() {
        return Err(Error::AssetNotFound("File does not exist".to_string()));
    } 
    let name = file.file_name();
    let mut thoughts = THOUGHTS.lock().unwrap();
    for i in 0..thoughts.len() {
        if thoughts[i]["id"] == id {
            thoughts[i]["content"] = serde_json::Value::String(content);
            fs::write(file, serde_json::to_string_pretty(&thoughts[i]).unwrap()).unwrap();
            break;
        }
    }
    let mut refresh = REFRESH_FLAG.lock().unwrap();
    *refresh = true;
    Ok(())
}