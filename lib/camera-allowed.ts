import { Alert } from "react-native";
import * as ImagePicker from "expo-image-picker";

/** Asks for the camera when that has not happened yet. After a "no", says where to change it. */
export async function cameraAllowed(): Promise<boolean> {
  const { granted } = await ImagePicker.requestCameraPermissionsAsync();
  if (!granted) Alert.alert("FytNova cannot use the camera", "You can allow it in your phone's settings.");
  return granted;
}
